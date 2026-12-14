import "dotenv/config";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
const {
  CONNECTOR_TOKEN: token,
  ERP_URL = "http://localhost:3000",
  TALLY_URL = "http://127.0.0.1:9000",
  TALLY_MODE = "mock",
  TALLY_COMPANY,
} = process.env;
const mock = TALLY_MODE === "mock";
const loopback = (url: string) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
if (
  !token ||
  token.length < 32 ||
  (!loopback(ERP_URL) && !ERP_URL.startsWith("https://")) ||
  !loopback(TALLY_URL)
)
  throw Error("Configure a token, HTTPS ERP and loopback Tally URL");
if (
  !mock &&
  (TALLY_MODE !== "live-test" || !TALLY_COMPANY || process.env.VERCEL)
)
  throw Error("Explicit live-test mode and test company required");
const file = ".connector-" + (mock ? "mock" : "test") + ".log";
const imported = new Set(
  existsSync(file) ? readFileSync(file, "utf8").split("\n") : [],
);
const parser = new XMLParser();
async function api(body: object) {
  const res = await fetch(ERP_URL + "/api/connector", {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Error("Connector HTTP " + res.status);
  return res.json();
}
async function main() {
  let endpoint = TALLY_URL;
  const server = createServer(async (req, res) => {
    let xml = "";
    for await (const chunk of req) xml += chunk;
    res.end(
      XMLValidator.validate(xml) === true
        ? "<RESPONSE><CREATED>1</CREATED><ERRORS>0</ERRORS></RESPONSE>"
        : "<RESPONSE><ERRORS>1</ERRORS></RESPONSE>",
    );
  });
  if (mock) {
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    endpoint =
      "http://127.0.0.1:" + (server.address() as { port: number }).port;
    console.log("SIMULATED TallyPrime endpoint");
  }
  try {
    for (;;) {
      const job = await api({ action: "claim" });
      if (!job) break;
      let status = "Failed sync",
        detail = "Invalid XML or unexpected company";
      if (
        XMLValidator.validate(job.xml) === true &&
        (mock ||
          parser.parse(job.xml).ENVELOPE.BODY.IMPORTDATA.REQUESTDESC
            .STATICVARIABLES.SVCURRENTCOMPANY === TALLY_COMPANY)
      ) {
        const success = mock ? "Simulated sync" : "Verified live sync";
        if (imported.has(job.id)) {
          status = success;
          detail = "Already recorded by this connector";
        } else
          try {
            const res = await fetch(endpoint, {
              method: "POST",
              redirect: "error",
              body: job.xml,
              headers: { "Content-Type": "text/xml; charset=utf-8" },
              signal: AbortSignal.timeout(10000),
            });
            const xml = await res.text(),
              r = parser.parse(xml).RESPONSE;
            if (
              res.ok &&
              XMLValidator.validate(xml) === true &&
              r?.CREATED === 1 &&
              r.ERRORS === 0 &&
              !r.LINEERROR
            ) {
              appendFileSync(file, job.id + "\n");
              imported.add(job.id);
              status = success;
              detail = mock
                ? "Mock endpoint accepted XML"
                : "Tally returned CREATED=1 and ERRORS=0";
            } else detail = "Check Tally response before retrying";
          } catch (e) {
            const refused =
              (e as { cause?: { code?: string } }).cause?.code ===
              "ECONNREFUSED";
            status = refused ? "Retry" : "Failed sync";
            detail = refused
              ? "Connection refused"
              : "Outcome uncertain. Reconcile manually before retry.";
            if (refused) await sleep(500 * job.attempts);
          }
      }
      console.log(job.ref, status);
      for (let n = 0; ; n++)
        try {
          await api({
            action: "result",
            status,
            detail,
            id: job.id,
            attempt: job.attempts,
          });
          break;
        } catch (e) {
          if (n === 2) throw e;
          await sleep(1000);
        }
    }
  } finally {
    server.close();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
