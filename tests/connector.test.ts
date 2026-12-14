import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { db, snapshot } from "../lib/db";
import { seed } from "../lib/seed";
import { POST } from "../app/api/connector/route";
import { operate } from "../lib/operations";
import { voucher } from "../lib/tally";
import { sum } from "../lib/model";
test("balanced vouchers and a protected connector round trip", async () => {
  const space = await seed(randomUUID()),
    d = await snapshot(space);
  const ref = d.entries.filter((e) => e.kind === "Sales").at(-1)!.ref;
  for (const kind of ["Sales", "Purchase", "Receipt", "Payment", "Master"]) {
    const e = d.entries.find((e) => e.kind === kind) ?? d.entries[0],
      p = d.parties.find((p) => p.id === e.partyId)!;
    const xml = voucher(
      kind,
      e.ref,
      e.date,
      { ...p, name: "Rice & Grain <demo>" },
      d.docs.find((x) => x.ref === e.ref)?.data ?? {
        total: Math.abs(e.amount),
      },
      d.settings,
    );
    assert.equal(XMLValidator.validate(xml), true);
    const msg = new XMLParser().parse(xml).ENVELOPE.BODY.IMPORTDATA.REQUESTDATA
      .TALLYMESSAGE;
    if (kind !== "Master")
      assert.equal(
        sum(
          msg.VOUCHER["ALLLEDGERENTRIES.LIST"].map(
            (l: { AMOUNT: number }) => l.AMOUNT,
          ),
        ),
        0,
      );
    else assert.equal(msg.LEDGER.NAME, "Rice & Grain <demo>");
  }
  process.env.CONNECTOR_TOKEN = randomUUID();
  process.env.CONNECTOR_WORKSPACE = space;
  assert.equal(
    (await POST(new Request("http://localhost", { method: "POST" }))).status,
    403,
  );
  await operate(space, "queue", { ref }, randomUUID());
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const part of req) body += part;
    const response = await POST(
      new Request("http://localhost/", {
        method: "POST",
        headers: { Authorization: req.headers.authorization! },
        body,
      }),
    );
    res.writeHead(response.status);
    res.end(await response.text());
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    const address = server.address() as { port: number };
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ["--import", "tsx", "scripts/connector.ts"],
      {
        env: {
          ...process.env,
          ERP_URL: "http://127.0.0.1:" + address.port,
          TALLY_MODE: "mock",
          TALLY_URL: "http://127.0.0.1:9000",
        },
      },
    );
    assert.match(stdout, /Simulated sync/);
    const job = await db.job.findUniqueOrThrow({
      where: { space_ref: { space, ref } },
    });
    assert.equal(job.status, "Simulated sync");
    assert.equal(job.attempts, 1);
    const claim = await POST(
      new Request("http://localhost/", {
        method: "POST",
        headers: { Authorization: "Bearer " + process.env.CONNECTOR_TOKEN },
        body: JSON.stringify({ action: "claim" }),
      }),
    );
    assert.equal(await claim.json(), null);
  } finally {
    server.close();
  }
});
