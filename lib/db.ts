import "../scripts/load-env.cjs";
import { PrismaClient, Prisma } from "@prisma/client";
import type { State } from "./model";
const root = globalThis as typeof globalThis & { millDb?: PrismaClient };
export const db = (root.millDb ??= new PrismaClient());
export type Tx = Prisma.TransactionClient;
export function plain<T>(v: unknown): T {
  return JSON.parse(
    JSON.stringify(v, function (k, x) {
      return Prisma.Decimal.isDecimal(this[k]) ? Number(x) : x;
    }),
  );
}
export async function snapshot(space: string, buyer = false) {
  const w = await db.workspace.findUniqueOrThrow({ where: { id: space } });
  const own = buyer || w.role === "Buyer",
    party = { space, ...(own ? { id: space + "-B0" } : {}) };
  const [parties, stocks, docs, moves, entries, audit, jobs] =
    await db.$transaction(
      [
        db.party.findMany({ where: party, orderBy: { id: "asc" } }),
        db.stock.findMany({
          where: { space, NOT: { store: { startsWith: "TEST" } } },
          orderBy: { id: "asc" },
        }),
        db.doc.findMany({
          where: { party, kind: { not: "Test" } },
          orderBy: [{ date: "desc" }, { created: "desc" }, { ref: "desc" }],
        }),
        db.movement.findMany({
          where: { stock: { space, NOT: { store: { startsWith: "TEST" } } } },
          orderBy: { id: "desc" },
          take: own ? 0 : undefined,
        }),
        db.entry.findMany({ where: { party }, orderBy: { id: "asc" } }),
        db.audit.findMany({
          where: { space },
          select: { role: true, action: true, created: true },
          orderBy: { id: "desc" },
          take: own ? 0 : 100,
        }),
        db.job.findMany({
          where: { space },
          orderBy: { updated: "desc" },
          take: own ? 0 : undefined,
        }),
      ],
      { isolationLevel: "RepeatableRead" },
    );
  return plain<State>({
    role: own ? "Buyer" : w.role,
    settings: own ? { tax: (w.settings as Prisma.JsonObject).tax } : w.settings,
    parties,
    stocks: own
      ? stocks.filter(
          (s) =>
            !s.lot &&
            s.product !== "50 kg jute bag" &&
            s.product !== "Sealing rolls",
        )
      : stocks,
    docs,
    moves,
    entries,
    audit,
    jobs,
  });
}
