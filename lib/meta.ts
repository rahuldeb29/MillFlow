import { z } from "zod";
// Deliberately disconnected from the public demo. Use only with a verified opt-in list.
export async function submitTemplate(
  recipient: string,
  approvedName: string,
  language: string,
  consent: boolean,
  authorize: boolean,
) {
  const { META_GRAPH_VERSION, META_PHONE_ID, META_TOKEN, META_AUTHORIZED } =
    process.env;
  if (!authorize || !consent || META_AUTHORIZED !== "true" || !META_TOKEN)
    throw Error("Live messaging disabled");
  const version = z
    .string()
    .regex(/^v\d+\.\d+$/)
    .parse(META_GRAPH_VERSION);
  const id = z.string().regex(/^\d+$/).parse(META_PHONE_ID);
  const res = await fetch(
    "https://graph.facebook.com/" + version + "/" + id + "/messages",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + META_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: z
          .string()
          .regex(/^\d{10,15}$/)
          .parse(recipient),
        type: "template",
        template: { name: approvedName, language: { code: language } },
      }),
    },
  );
  if (!res.ok) throw Error("Meta refused template submission");
  return { status: "Submitted to Meta", response: await res.json() };
}
