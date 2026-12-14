export async function request(
  action: string,
  input: object,
  key = crypto.randomUUID(),
  portal = false,
) {
  const res = await fetch("/api" + (portal ? "?mobile" : ""), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, input, key }),
  });
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => null))?.error || "Please reload the demo",
    );
  return res.json();
}
