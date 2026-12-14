import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db, plain, type Tx } from "./db";
import {
  type Party,
  type Stock,
  type Doc,
  type Detail,
  type Settings,
  roles,
  stores,
  varieties,
  outputs,
  day,
  can,
  sum,
  assess,
  price,
  credit,
  item,
  message,
  available,
  active,
  defaults,
  catalog,
} from "./model";
import { voucher } from "./tally";
import { randomUUID } from "node:crypto";
export class Problem extends Error {}
function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new Problem(msg);
}
const str = z.string().trim().min(1).max(180),
  kg = z.number().min(0).max(1000000).multipleOf(0.001),
  pos = kg.positive(),
  cash = z.number().nonnegative().max(10000000).multipleOf(0.01),
  pct = cash.max(100),
  store = z.enum(stores),
  date = z.iso.date();
const line = z.object({
  stock: str,
  qty: pos,
  rate: cash.positive().max(10000),
});
const lineList = z.array(line).min(1).max(12);
const batch = z.object({
  input: pos,
  out: z.array(kg).length(10),
  line: str,
  date: date
    .max(10)
    .refine((d) => d <= day(), "Production date cannot be in the future"),
});
const order = z.object({
  partyId: str,
  broker: z.string().max(80).default(""),
  address: str,
  terms: str,
  due: date,
  lines: lineList,
  draft: z.boolean().optional(),
  mobile: z.boolean().optional(),
});
const fields = (obj: Record<string, unknown>) =>
  z.object(Object.fromEntries(Object.keys(obj).map((k) => [k, str])));
const settings = z.object({
  allowed: pct,
  freeMatter: pct,
  extra: pct,
  tax: z.object(Object.fromEntries(catalog.map((k) => [k, pct]))),
  mapping: fields(defaults.mapping),
  templates: fields(defaults.templates),
});
const refFor = (prefix: string) =>
  prefix + "-" + randomUUID().slice(0, 6).toUpperCase();
export async function operate(
  space: string,
  action: string,
  input: unknown,
  key: string,
  portal = false,
) {
  z.string().uuid().parse(key);
  for (let n = 0; ; n++) {
    try {
      return await db.$transaction(
        async (tx) => {
          const [w] = await tx.$queryRaw<
            { role: string; settings: Settings }[]
          >`SELECT role,settings FROM "Workspace" WHERE id=${space} FOR SHARE`;
          check(w, "Session expired");
          const role = portal ? "Buyer" : w.role;
          check(can(role, action), "Permission denied for this role");
          const prev = await tx.audit.findUnique({
            where: { space_key: { space, key } },
          });
          if (prev) {
            check(
              prev.action === action && prev.role === role,
              "Key already used",
            );
            return prev.result as { ref: string };
          }
          const result = await apply(
            tx,
            space,
            role,
            w.settings,
            action,
            input,
          );
          await tx.audit.create({ data: { space, key, action, role, result } });
          return result;
        },
        { timeout: 15000, maxWait: 10000, isolationLevel: "ReadCommitted" },
      );
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        ["P2034", "P2002", "P2028"].includes(e.code) &&
        n < 2
      )
        continue;
      if (n === 0 && e instanceof Problem) {
        const prior = await db.audit.findUnique({
          where: { space_key: { space, key } },
        });
        if (prior) continue;
      }
      throw e;
    }
  }
}
async function apply(
  tx: Tx,
  space: string,
  role: string,
  s: Settings,
  a: string,
  body: unknown,
) {
  const now = day(),
    buyer = space + "-B0";
  async function party(id: string, kind?: string) {
    const [p] = plain<Party[]>(
      await tx.$queryRaw`SELECT * FROM "Party" WHERE space=${space} AND id=${id} FOR UPDATE`,
    );
    check(
      p && (!kind || kind === p.kind) && (role !== "Buyer" || id === buyer),
      "Invalid party",
    );
    return p;
  }
  async function doc(id: string, kind: string) {
    const [d] = plain<Doc[]>(
      await tx.$queryRaw`SELECT d.* FROM "Doc" d JOIN "Party" p ON p.id=d."partyId" WHERE p.space=${space} AND d.id=${id} AND d.kind=${kind} FOR UPDATE OF d`,
    );
    check(d && (role !== "Buyer" || d.partyId === buyer), "Record unavailable");
    return d;
  }
  async function lock(ids: string[], test = false) {
    const rows = plain<Stock[]>(
      await tx.$queryRaw(
        Prisma.sql`SELECT * FROM "Stock" WHERE space=${space} AND id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`,
      ),
    );
    check(
      rows.length === ids.length &&
        rows.every((r) => r.store.startsWith("TEST") === test),
      "Choose valid, distinct stock rows",
    );
    return rows;
  }
  async function target(product: string, store: string, lot = "") {
    return (
      await tx.stock.upsert({
        where: { space_product_store_lot: { space, product, store, lot } },
        create: { id: randomUUID(), space, product, store, lot, qty: 0 },
        update: {},
      })
    ).id;
  }
  async function move(
    stockId: string,
    ref: string,
    kind: string,
    qty: number,
    held = 0,
    date = now,
  ) {
    await tx.stock.update({
      where: { id: stockId },
      data: { qty: { increment: qty }, held: { increment: held } },
    });
    await tx.movement.create({ data: { stockId, ref, kind, qty, held, date } });
  }
  async function post(p: Party, ref: string, kind: string, amount: number) {
    await tx.party.update({
      where: { id: p.id },
      data: { balance: { increment: amount } },
    });
    await tx.entry.create({
      data: { partyId: p.id, ref, date: now, kind, amount },
    });
  }
  async function create(
    partyId: string,
    kind: string,
    ref: string,
    status: string,
    data: Detail,
    parentId?: string,
    date = now,
  ) {
    return tx.doc.create({
      data: {
        id: space + "-" + ref,
        kind,
        ref,
        partyId,
        date,
        status,
        data,
        parentId,
      },
    });
  }
  async function notify(
    p: Party,
    event: keyof Settings["templates"],
    ref: string,
    data: Detail,
    parentId?: string,
  ) {
    return create(
      p.id,
      "Message",
      refFor("WA"),
      "Simulated",
      message(event, p, ref, data, s),
      parentId,
    );
  }
  const id = () => z.object({ id: str }).parse(body).id;
  if (a === "lot") {
    const { partyId, ...x } = z
      .object({
        partyId: str,
        broker: str,
        variety: z.enum(varieties),
        vehicle: str,
        gross: pos,
        tare: kg,
        bags: z.number().int().positive(),
        rate: cash.positive(),
        freight: cash,
        brokerage: cash,
        store,
        notes: z.string().max(500),
      })
      .parse(body);
    const net = sum([x.gross, -x.tare]);
    check(net > 0, "Gross must exceed tare");
    await party(partyId, "Supplier");
    const ref = refFor("PPL");
    await create(partyId, "Lot", ref, "Lab pending", { ...x, net });
    return { ref };
  }
  if (a === "quality") {
    const d = await doc(id(), "Lot"),
      x = d.data;
    check(d.status === "Lab pending", "Quality already recorded");
    const { approve, ...q } = z
      .object({
        moisture: pct,
        matter: pct,
        damaged: pct,
        discolored: pct,
        other: pct,
        approve: z.boolean(),
      })
      .parse(body);
    const values = assess(x.net!, x.rate!, x.freight!, x.brokerage!, q, s);
    const data = { ...x, ...q, ...values };
    if (approve) {
      check(values.adjusted > 0, "Deductions exceed net weight");
      data.raw = await target(x.variety + " paddy", x.store!, d.ref);
      await move(data.raw, d.ref, "Procurement", x.net!);
      await post(await party(d.partyId), d.ref, "Purchase", values.total);
    }
    await tx.doc.update({
      where: { id: d.id },
      data: { status: approve ? "Approved" : "Rejected", data },
    });
    return { ref: d.ref };
  }
  if (a === "batch" || a === "complete") {
    const d = await doc(id(), a === "batch" ? "Lot" : "Batch"),
      x = d.data;
    check(
      d.status === (a === "batch" ? "Approved" : "In progress"),
      "Lot unavailable or batch already closed",
    );
    const { date, ...b } = batch.parse(body);
    check(date >= d.date, "Date must follow lot arrival or batch start");
    const done =
      a === "complete" || z.object({ finish: z.boolean() }).parse(body).finish;
    const [raw] = await lock([x.raw!]);
    check(available(raw) >= b.input, "Insufficient raw paddy");
    const ref = a === "batch" ? refFor("MB") : d.ref;
    const data = {
      ...b,
      lot: raw.lot,
      raw: raw.id,
      variety: x.variety,
      ...(done ? { completed: date } : {}),
    };
    if (done) {
      check(
        sum(b.out) === b.input,
        "Outputs including processing loss must equal input",
      );
      await move(raw.id, ref, "Milling input", -b.input, 0, date);
      for (let i = 0; i < 9; i++) {
        const prod = i ? outputs[i] : x.variety!;
        const dest = await target(prod, i ? stores[3] : stores[1]);
        if (b.out[i]) await move(dest, ref, outputs[i], b.out[i], 0, date);
      }
    }
    if (a === "batch")
      await create(
        d.partyId,
        "Batch",
        ref,
        done ? "Completed" : "In progress",
        data,
        d.id,
        date,
      );
    else
      await tx.doc.update({
        where: { id: d.id },
        data: { status: "Completed", data, date },
      });
    return { ref };
  }
  if (a === "transfer") {
    const { qty, to } = z.object({ qty: pos, to: store }).parse(body);
    const [src] = await lock([id()]);
    check(
      src.store !== to && qty <= available(src) && !src.lot,
      "Select a different store and available non-lot stock",
    );
    check(
      item(src.product).unit === "kg" || Number.isInteger(qty),
      "Use whole pieces",
    );
    const dst = await target(src.product, to),
      ref = refFor("TR");
    await move(src.id, ref, "Transfer out", -qty);
    await move(dst, ref, "Transfer in", qty);
    return { ref };
  }
  if (a === "order" || a === "confirm" || a === "test") {
    const test = a === "test";
    const draft = a === "confirm" ? await doc(id(), "Order") : null;
    check(!draft || draft.status === "Draft", "Already submitted");
    const trial = test
      ? z
          .object({ run: z.string().uuid(), who: z.enum(["A", "B"]) })
          .parse(body)
      : null;
    const x = order.parse(
      trial
        ? {
            partyId: space + "-B" + (trial.who === "A" ? 0 : 1),
            address: "Isolated",
            terms: "Test",
            due: now,
            lines: [{ stock: space + trial.run, qty: 700, rate: 1 }],
          }
        : draft
          ? { ...draft.data, partyId: draft.partyId, lines: draft.data.rows }
          : body,
    );
    const { lines, partyId, draft: isDraft, mobile, ...info } = x;
    const stocks = await lock(
      lines.map((l) => l.stock),
      test,
    );
    for (const l of lines) {
      const stock = stocks.find((r) => r.id === l.stock)!;
      check(
        !stock.lot && item(stock.product).unit === "kg",
        "Invalid sale product",
      );
      if (!isDraft)
        check(available(stock) >= l.qty, "Insufficient available stock");
      if (role === "Buyer" || mobile) l.rate = item(stock.product).rate;
    }
    const p = await party(partyId, "Buyer");
    const values = price(lines, stocks, p, s);
    if (!isDraft && !test) {
      const orders = plain<Doc[]>(
        await tx.doc.findMany({ where: { partyId, kind: "Order" } }),
      );
      check(credit(p, orders) >= values.total, "Insufficient available credit");
    }
    const data = {
      ...info,
      ...values,
      source: mobile || role === "Buyer" ? "Mobile" : "ERP",
    };
    const ref = draft?.ref ?? refFor(test ? "TEST" : "SO");
    if (draft)
      await tx.doc.update({
        where: { id: draft.id },
        data: { data, status: "Confirmed" },
      });
    else
      await create(
        p.id,
        test ? "Test" : "Order",
        ref,
        isDraft ? "Draft" : "Confirmed",
        data,
      );
    if (!isDraft) {
      for (const l of lines)
        await move(l.stock, ref, "Order reservation", 0, l.qty);
      if (!test) await notify(p, "Order", ref, data, space + "-" + ref);
    }
    return { ref };
  }
  if (["ready", "cancel", "invoice", "dispatch"].includes(a)) {
    const d = await doc(id(), "Order"),
      x = d.data;
    const open = active(d);
    check(
      open ||
        (a === "invoice" && d.status === "Dispatched") ||
        (a === "cancel" && d.status === "Draft"),
      "Order already closed or not confirmed",
    );
    if (a === "cancel" || a === "dispatch") {
      check(a !== "cancel" || !x.invoice, "Cannot cancel an invoiced order");
      if (open) {
        const stocks = await lock(x.rows!.map((l) => l.stock));
        for (const l of x.rows!) {
          check(
            stocks.find((r) => r.id === l.stock)!.held >= l.qty,
            "Reservation missing",
          );
          await move(
            l.stock,
            d.ref,
            a === "cancel" ? "Cancellation" : "Dispatch",
            a === "cancel" ? 0 : -l.qty,
            -l.qty,
          );
        }
      }
    }
    const p = await party(d.partyId);
    let ref = d.ref,
      status = d.status;
    if (a === "invoice") {
      check(!x.invoice, "Already invoiced");
      ref = refFor("INV");
      const bill = await create(
        p.id,
        "Invoice",
        ref,
        "Issued",
        { ...x, order: d.ref },
        d.id,
      );
      x.invoice = ref;
      await post(p, ref, "Sales", x.total!);
      await notify(p, "Invoice", ref, x, bill.id);
    } else if (a === "dispatch") {
      const { date: shipDate, ...ship } = z
        .object({
          vehicle: str,
          driver: str,
          contact: z.string().regex(/^\d{10}$/),
          transporter: str,
          kg: pos,
          destination: str,
          lr: str,
          date,
        })
        .parse(body);
      check(
        ship.kg === x.kg && shipDate >= d.date && shipDate <= now,
        "Confirm full order weight and a valid dispatch date",
      );
      status = "Dispatched";
      ref = refFor("GP");
      const gate = await create(
        p.id,
        "Dispatch",
        ref,
        status,
        { ...ship, order: d.ref },
        d.id,
        shipDate,
      );
      await notify(p, "Dispatch", d.ref, ship, gate.id);
    } else status = a === "cancel" ? "Cancelled" : "Ready for dispatch";
    await tx.doc.update({ where: { id: d.id }, data: { status, data: x } });
    return { ref };
  }
  if (a === "payment" || a === "remind") {
    const p = await party(id());
    check(p.balance > 0, "No outstanding balance");
    if (a === "remind") {
      check(p.kind === "Buyer", "Select a buyer");
      return { ref: (await notify(p, "Reminder", p.name, {})).ref };
    }
    const { amount } = z.object({ amount: cash.positive() }).parse(body);
    check(amount <= p.balance, "Amount exceeds balance");
    const sale = p.kind === "Buyer",
      ref = refFor(sale ? "RC" : "PY");
    await post(p, ref, sale ? "Receipt" : "Payment", -amount);
    return { ref };
  }
  if (a === "settings") {
    const val = settings.parse(body);
    await tx.workspace.update({
      where: { id: space },
      data: { settings: val },
    });
    return { ref: "Settings" };
  }
  if (a === "queue" || a === "simulate") {
    const { ref } = z.object({ ref: str }).parse(body);
    const e = await tx.entry.findFirst({ where: { ref, party: { space } } });
    const p = await party(e?.partyId ?? ref);
    const d = plain<Doc | null>(
      await tx.doc.findFirst({ where: { ref, partyId: p.id } }),
    );
    const xml = voucher(
      e?.kind ?? "Master",
      ref,
      e?.date ?? now,
      p,
      d?.data ?? { total: Math.abs(Number(e?.amount || 0)) },
      s,
    );
    const previous = await tx.job.findUnique({
      where: { space_ref: { space, ref } },
    });
    check(
      !previous ||
        ["Ready for export", "XML generated", "Simulated sync"].includes(
          previous.status,
        ),
      "Job already submitted or needs review",
    );
    const fields = {
      xml,
      status: a === "queue" ? "Awaiting Tally connection" : "Simulated sync",
      detail:
        a === "queue"
          ? "Pending local connector"
          : "Local simulation • no live submission",
    };
    await tx.job.upsert({
      where: { space_ref: { space, ref } },
      create: { id: space + "-" + ref, space, ref, ...fields },
      update: fields,
    });
    return { ref };
  }
  throw new Problem("Unsupported operation");
}
export async function switchRole(space: string, role: string) {
  await db.workspace.update({
    where: { id: space },
    data: { role: z.enum(roles).parse(role) },
  });
}
