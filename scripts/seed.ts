import { seed } from "../lib/seed";
import { db, snapshot } from "../lib/db";
import { pdf } from "../lib/pdf";
import { voucher } from "../lib/tally";
import { mkdir, writeFile } from "node:fs/promises";
async function main() {
  const space = await seed(crypto.randomUUID()),
    d = await snapshot(space);
  await mkdir("output/pdf", { recursive: true });
  for (const kind of ["Invoice", "Dispatch"]) {
    const doc = d.docs.find((x) => x.kind === kind)!;
    await writeFile(
      "output/pdf/" + (kind === "Invoice" ? "invoice" : "gate-pass") + ".pdf",
      await pdf(
        doc,
        d.parties.find((p) => p.id === doc.partyId)!,
      ),
    );
  }
  for (const kind of ["Sales", "Purchase", "Receipt", "Payment", "Master"]) {
    const e = d.entries.find((x) => x.kind === kind) ?? d.entries[0],
      p = d.parties.find((x) => x.id === e.partyId)!;
    await writeFile(
      "output/" + kind + ".xml",
      voucher(
        kind,
        e.ref,
        e.date,
        p,
        d.docs.find((x) => x.ref === e.ref)?.data ?? {
          total: Math.abs(e.amount),
        },
        d.settings,
      ),
    );
  }
  console.log(
    "Seeded demo and wrote examples",
    d.parties.length,
    d.stocks.length,
    d.docs.length,
  );
}
main().finally(() => db.$disconnect());
