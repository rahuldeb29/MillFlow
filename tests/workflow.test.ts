import test from "node:test";
import assert from "node:assert/strict";
import { XMLValidator } from "fast-xml-parser";
import { randomUUID } from "node:crypto";
import { db, snapshot } from "../lib/db";
import { operate, switchRole } from "../lib/operations";
import { seed } from "../lib/seed";
import {
  assess,
  defaults,
  day,
  yieldFor,
  available,
  price,
  credit,
} from "../lib/model";
import { pdf } from "../lib/pdf";
import { voucher } from "../lib/tally";
test("MillFlow PostgreSQL lifecycle", async (t) => {
  const space = await seed(randomUUID()),
    state = () => snapshot(space);
  const run = (a: string, x: object, key = randomUUID()) =>
    operate(space, a, x, key);
  const orig = await state(),
    p = orig.parties.find((p) => p.id === space + "-B0")!,
    supplier = orig.parties.find((p) => p.kind === "Supplier")!;
  const lot = {
    partyId: supplier.id,
    variety: "Sona Masoori",
    gross: 16200,
    tare: 6200,
    rate: 2450,
    freight: 2100,
    brokerage: 750,
    vehicle: "KA36",
    bags: 200,
    store: "Main Godown",
    notes: "",
    broker: "Rao",
  };
  const q = {
    moisture: 16,
    matter: 1,
    damaged: 0,
    discolored: 0,
    other: 0,
    approve: true,
  };
  const { ref } = await run("lot", lot),
    id = space + "-" + ref;
  await t.test("purchase, deductions, approval and replay", async () => {
    assert.equal(assess(10000, 2450, 2100, 750, q, defaults).total, 240500);
    const key = randomUUID();
    await Promise.all([
      run("quality", { id, ...q }, key),
      run("quality", { id, ...q }, key),
    ]);
    await assert.rejects(run("quality", { id, ...q }), /already/);
    assert.equal((await state()).stocks.find((s) => s.lot === ref)?.qty, 10000);
  });
  const rice = orig.stocks.find((s) => s.product === "Sona Masoori")!;
  const current = async () =>
    (await state()).stocks.find((s) => s.id === rice.id)!;
  await t.test(
    "production conserves mass and updates inventory once",
    async () => {
      const batch = {
        id,
        input: 10000,
        date: day(),
        line: "Line 1",
        out: yieldFor(10000),
        finish: false,
      };
      const b = await run("batch", batch);
      batch.id = space + "-" + b.ref;
      await assert.rejects(
        run("complete", { ...batch, out: yieldFor(11000) }),
        /equal input/,
      );
      await run("complete", batch);
      await assert.rejects(run("complete", batch));
      assert.equal((await current()).qty, rice.qty + 6520);
      assert.equal((await state()).stocks.find((s) => s.lot === ref)?.qty, 0);
    },
  );
  const order = {
    partyId: p.id,
    address: "Raichur",
    terms: "10 days",
    due: day(),
    lines: [{ stock: rice.id, qty: 500, rate: 54 }],
  };
  await t.test(
    "insufficient stock, credit and cancelled reservation",
    async () => {
      await assert.rejects(
        run("order", { ...order, lines: [{ ...order.lines[0], qty: 999999 }] }),
        /stock/,
      );
      await assert.rejects(
        run("order", { ...order, partyId: space + "-B19" }),
        /credit/,
      );
      const r = await run("order", order);
      assert.equal((await current()).held, rice.held + 500);
      await run("cancel", { id: space + "-" + r.ref });
      assert.equal((await current()).held, rice.held);
    },
  );
  await t.test(
    "simultaneous 700 kg orders compete for 1000 kg via the same confirmation path",
    async () => {
      const runId = randomUUID();
      await db.stock.create({
        data: {
          id: space + runId,
          space,
          store: "TEST" + runId,
          product: "IR64",
          qty: 1000,
        },
      });
      const results = await Promise.allSettled(
        ["A", "B"].map((who) => run("test", { run: runId, who })),
      );
      assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
      assert.match(
        results.find((x) => x.status === "rejected")!.reason.message,
        /Insufficient available stock/,
      );
      assert.equal(
        Number(
          (await db.stock.findUniqueOrThrow({ where: { id: space + runId } }))
            .held,
        ),
        700,
      );
    },
  );
  await t.test(
    "invoice, GST, PDF, XML, rollback, dispatch and notifications",
    async () => {
      const before = await current(),
        o = await run("order", order),
        id = space + "-" + o.ref;
      const invoice = await run("invoice", { id });
      await assert.rejects(run("invoice", { id }));
      const bill = (await state()).docs.find((x) => x.ref === invoice.ref)!;
      assert.equal(bill.data.cgst, 675);
      assert.equal(bill.data.total, 28350);
      assert.equal(
        price(
          order.lines,
          [rice],
          orig.parties.find((p) => p.id === space + "-B1")!,
          defaults,
        ).igst,
        1350,
      );
      assert.ok((await pdf(bill, p)).length > 1000);
      assert.equal(
        XMLValidator.validate(
          voucher("Sales", invoice.ref, day(), p, bill.data, defaults),
        ),
        true,
      );
      const ship = {
        id,
        vehicle: "KA 300",
        driver: "Raj",
        contact: "0000000000",
        transporter: "Trucks",
        destination: "Test",
        lr: "12",
        date: day(),
        kg: 500,
      };
      await assert.rejects(run("dispatch", { ...ship, kg: 400 }));
      assert.equal((await current()).qty, before.qty);
      const gp = await run("dispatch", ship);
      await assert.rejects(run("dispatch", ship));
      const after = await state();
      assert.ok(
        (
          await pdf(
            after.docs.find((x) => x.ref === gp.ref)!,
            p,
          )
        ).length > 1000,
      );
      assert.equal(available(await current()), available(before) - 500);
      assert.equal((await current()).held, before.held);
      assert.equal(
        after.docs.filter((d) => d.kind === "Message").length,
        orig.docs.filter((d) => d.kind === "Message").length + 4,
      );
      await run("payment", { id: p.id, amount: 1000 });
      const paid = await state();
      assert.equal(
        credit(
          paid.parties.find((r) => r.id === p.id)!,
          paid.docs,
        ),
        credit(p, orig.docs) - 27350,
      );
    },
  );
  await t.test("server role and buyer boundaries", async () => {
    await switchRole(space, "Buyer");
    await assert.rejects(run("lot", lot), /Permission/);
    await assert.rejects(run("order", { ...order, partyId: space + "-B1" }));
    const d = await state();
    assert.equal(d.parties.length, 1);
    assert.ok(d.docs.every((x) => x.partyId === p.id));
  });
});
