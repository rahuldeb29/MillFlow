import { db } from "@/lib/db";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
export async function POST(req: Request) {
  const token = process.env.CONNECTOR_TOKEN;
  const got = Buffer.from(req.headers.get("Authorization") || "");
  const expected = Buffer.from("Bearer " + token);
  const space = process.env.CONNECTOR_WORKSPACE;
  if (
    !space ||
    !token ||
    token.length < 32 ||
    got.length !== expected.length ||
    !timingSafeEqual(got, expected)
  )
    return new Response(null, { status: 403 });
  const parsed = z
    .discriminatedUnion("action", [
      z.object({ action: z.literal("claim") }),
      z.object({
        action: z.literal("result"),
        id: z.string(),
        attempt: z.number().int(),
        status: z.enum([
          "Simulated sync",
          "Verified live sync",
          "Failed sync",
          "Retry",
        ]),
        detail: z.string().max(250),
      }),
    ])
    .safeParse(await req.json());
  if (!parsed.success) return new Response(null, { status: 400 });
  const x = parsed.data;
  if (x.action === "result") {
    const status =
      x.status === "Retry"
        ? x.attempt < 3
          ? "Awaiting Tally connection"
          : "Failed sync"
        : x.status;
    const r = await db.job.updateMany({
      where: { id: x.id, space, status: "Processing", attempts: x.attempt },
      data: { status, detail: x.detail },
    });
    return Response.json(r);
  }
  return Response.json(
    await db.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM "Job" WHERE space=${space} AND status='Awaiting Tally connection' ORDER BY updated LIMIT 1 FOR UPDATE SKIP LOCKED`;
      if (!row) return null;
      return tx.job.update({
        where: { id: row.id },
        data: { status: "Processing", attempts: { increment: 1 } },
      });
    }),
  );
}
