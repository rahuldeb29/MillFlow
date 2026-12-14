import { NextRequest, NextResponse } from "next/server";
import { db, snapshot } from "@/lib/db";
import { seed } from "@/lib/seed";
import { operate, Problem, switchRole } from "@/lib/operations";
import { randomUUID } from "node:crypto";
import { z } from "zod";
export const maxDuration = 60;
function reply(data: unknown, space?: string) {
  const res = NextResponse.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
  if (space)
    res.cookies.set("millflow", space, {
      sameSite: "lax",
      httpOnly: true,
      secure: !!process.env.VERCEL,
      maxAge: 86400 * 7,
      path: "/",
    });
  return res;
}
export async function GET(req: NextRequest) {
  const cookie = req.cookies.get("millflow")?.value;
  const space =
    cookie && (await db.workspace.findUnique({ where: { id: cookie } }))
      ? cookie
      : await seed(randomUUID());
  return reply(
    await snapshot(space, req.nextUrl.searchParams.has("mobile")),
    space,
  );
}
export async function POST(req: NextRequest) {
  const space = req.cookies.get("millflow")?.value;
  if (
    !space ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response(null, { status: 403 });
  try {
    const { action, input, key } = z
      .object({
        action: z.string(),
        input: z.record(z.string(), z.unknown()),
        key: z.string().uuid(),
      })
      .parse(await req.json());
    const portal = req.nextUrl.searchParams.has("mobile");
    if (!portal && action === "role") {
      await switchRole(space, z.string().parse(input.role));
      return reply({ ref: "Role" });
    }
    const w = await db.workspace.findUniqueOrThrow({ where: { id: space } });
    if (
      !portal &&
      action === "reset" &&
      w.role === "Admin" &&
      input.confirm === true
    )
      return reply({ ref: "New workspace" }, await seed(randomUUID()));
    if (
      !portal &&
      action === "weigh" &&
      ["Admin", "Procurement Operator"].includes(w.role)
    )
      return reply({
        weight:
          (input.tare ? 6100 : 31900) + 50 * Math.floor(Math.random() * 10),
      });
    if (!portal && action === "race" && w.role === "Admin") {
      const run = randomUUID();
      await db.stock.create({
        data: {
          id: space + run,
          space,
          product: "IR64",
          store: "TEST" + run,
          qty: 1000,
        },
      });
      return reply({ run });
    }
    if (!portal && action === "remaining" && w.role === "Admin") {
      const stock = await db.stock.findUniqueOrThrow({
        where: { id: space + z.string().uuid().parse(input.run) },
      });
      return reply({ remaining: Number(stock.qty) - Number(stock.held) });
    }
    return reply(await operate(space, action, input, key, portal));
  } catch (e) {
    if (e instanceof z.ZodError)
      return NextResponse.json(
        {
          error: e.issues
            .map((i) => i.path.join(".") + " " + i.message)
            .join(", "),
        },
        { status: 400 },
      );
    if (e instanceof Problem)
      return NextResponse.json({ error: e.message }, { status: 409 });
    console.error(e);
    return NextResponse.json(
      { error: "Could not commit. Refresh and retry." },
      { status: 500 },
    );
  }
}
