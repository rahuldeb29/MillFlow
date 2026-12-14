import { useState } from "react";
import {
  Copy,
  Download,
  ShieldCheck,
  Paperclip,
  CheckCheck,
} from "lucide-react";
import { XMLValidator } from "fast-xml-parser";
import {
  Button,
  Panel,
  Table,
  by,
  findParty,
  Tag,
  useERP,
  download,
} from "./shared";
import { request } from "./request";
import { voucher } from "@/lib/tally";
import { can, day, defaults } from "@/lib/model";
export function Tally() {
  const { d, save, busy, notice } = useERP(),
    list = [
      ...d.entries
        .filter((x) =>
          ["Sales", "Purchase", "Payment", "Receipt"].includes(x.kind),
        )
        .reverse(),
      ...d.parties.map((p) => ({
        ref: p.id,
        partyId: p.id,
        kind: "Master",
        date: day(),
        amount: 0,
      })),
    ];
  const [idx, I] = useState(0),
    v = list[idx],
    p = d.parties.find((p) => p.id === v.partyId)!;
  const xml = voucher(
    v.kind,
    v.ref,
    v.date,
    p,
    d.docs.find((x) => x.ref === v.ref)?.data ?? { total: Math.abs(v.amount) },
    d.settings,
  );
  const valid = XMLValidator.validate(xml) === true;
  return (
    <div className="stack">
      <div className="highlight">
        Cloud ERP → Local connector → TallyPrime XML / HTTP{" "}
        <Tag>Awaiting Tally connection</Tag>
      </div>
      <div className="two">
        <Panel title="Voucher export">
          <div className="stack">
            <label>
              Voucher or party master
              <select value={idx} onChange={(e) => I(+e.target.value)}>
                {list.map((e, i) => (
                  <option key={e.ref} value={i}>
                    {e.kind} · {e.kind === "Master" ? "" : e.ref}{" "}
                    {d.parties.find((x) => x.id === e.partyId)?.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="between">
              <Tag>{valid ? "XML generated" : "Invalid XML"}</Tag>
              <small>{valid ? "Ready for export" : "Review mappings"}</small>
            </div>
            <pre>{xml}</pre>
            <div className="row">
              <Button
                disabled={!valid}
                onClick={() =>
                  download(
                    v.kind + "-" + v.ref + ".xml",
                    xml,
                    "application/xml",
                  )
                }
              >
                <Download />
                Download XML
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(xml);
                  notice("XML copied");
                }}
              >
                <Copy />
                Copy XML
              </Button>
            </div>
            {can(d.role, "queue") && (
              <div className="row">
                <Button
                  disabled={busy || !valid}
                  onClick={() => save("simulate", { ref: v.ref })}
                >
                  Simulate sync
                </Button>
                <Button
                  disabled={busy || !valid}
                  variant="outline"
                  onClick={() => save("queue", { ref: v.ref })}
                >
                  Queue for connector
                </Button>
              </div>
            )}
            <small>
              Validate imports in a test company on the client’s TallyPrime
              version. Simulation never posts to Tally.
            </small>
          </div>
        </Panel>
        <Config section="mapping" />
      </div>
      <h3>Synchronization log</h3>
      <Table
        heads={["Reference", "Updated", "Status", "Details"]}
        rows={d.jobs.map((j) => [
          j.ref,
          new Date(j.updated).toLocaleString("en-IN"),
          j.status,
          j.detail,
        ])}
        filter={2}
      />
    </div>
  );
}
export function Config({
  section,
}: {
  section: "templates" | "mapping" | "quality";
}) {
  const { d, save, busy } = useERP(),
    [s, S] = useState(d.settings);
  const part = section === "quality" ? null : section;
  return (
    <Panel
      title={
        part === "mapping"
          ? "ERP to Tally ledger mapping"
          : part
            ? "Message templates"
            : "Quality rules & product tax rates"
      }
    >
      <div className="stack">
        {part ? (
          Object.entries(s[part]).map(([k, v]) => (
            <label key={k}>
              {k}
              {part === "mapping" ? (
                <input
                  value={v}
                  onChange={(e) =>
                    S({ ...s, [part]: { ...s[part], [k]: e.target.value } })
                  }
                />
              ) : (
                <textarea
                  value={v}
                  onChange={(e) =>
                    S({ ...s, [part]: { ...s[part], [k]: e.target.value } })
                  }
                />
              )}
            </label>
          ))
        ) : (
          <>
            <p>
              Illustrative deductions require mill owner approval. Demo GST
              rates apply to new orders. Confirm product classification and
              applicable rates before live use.
            </p>
            <div className="fields">
              {(["allowed", "freeMatter", "extra"] as const).map((k, i) => (
                <label key={k}>
                  {
                    [
                      "Allowed moisture",
                      "Allowed foreign matter",
                      "Additional deduction",
                    ][i]
                  }{" "}
                  %
                  <input
                    type="number"
                    value={s[k]}
                    onChange={(e) => S({ ...s, [k]: +e.target.value })}
                  />
                </label>
              ))}
              {Object.keys(defaults.tax)
                .slice(5, 18)
                .map((k) => (
                  <label key={k}>
                    {k} GST %
                    <input
                      type="number"
                      value={s.tax[k]}
                      onChange={(e) =>
                        S({ ...s, tax: { ...s.tax, [k]: +e.target.value } })
                      }
                    />
                  </label>
                ))}
            </div>
          </>
        )}
        {part === "mapping" && (
          <small>Use {"{party}"} to substitute each party name.</small>
        )}
        {can(d.role, "settings") && (
          <Button disabled={busy} onClick={() => save("settings", s)}>
            Save changes
          </Button>
        )}
      </div>
    </Panel>
  );
}
export function WhatsApp() {
  const { d, open } = useERP(),
    [id, I] = useState(""),
    messages = by(d, "Message"),
    m = messages.find((x) => x.id === id) ?? messages[0],
    p = findParty(d, m);
  return (
    <div className="stack">
      <div className="two">
        <Panel title="Conversation preview">
          <div className="conversation">
            <strong>{p.name}</strong>
            <p>{p.info.phone} · Simulation</p>
            {messages
              .filter((x) => x.partyId === p.id && x.date <= m.date)
              .slice(0, 4)
              .reverse()
              .map((x) => (
                <div key={x.id}>
                  {x.data.text}
                  {x.data.attachment && (
                    <button onClick={() => open("detail", x.parentId!)}>
                      <Paperclip size={15} />
                      {x.data.attachment}
                    </button>
                  )}
                  <small>
                    {x.date} · {x.status} <CheckCheck size={14} />
                  </small>
                </div>
              ))}
          </div>
          <p>
            Simulation only. Production delivery requires approved Meta
            templates and recipient opt-in.
          </p>
        </Panel>
        <Config section="templates" />
      </div>
      <h3>Delivery log</h3>
      <Table
        heads={["Event", "Recipient", "Date", "Reference", "Status"]}
        filter={0}
        rows={messages.map((x) => [
          x.data.event,
          findParty(d, x).name,
          x.date,
          x.data.order,
          x.status,
        ])}
        click={(i) => {
          I(messages[i].id);
          window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}
export function Settings() {
  const { d, open } = useERP();
  return (
    <div className="two">
      <Config section="quality" />
      <div className="stack">
        <Panel title="Demo workspace">
          <p>
            This browser has its own fictional records. Reset switches it to a
            new dataset. Other visitors keep their data.
          </p>
          <Button variant="outline" onClick={() => open("reset")}>
            Reset Demo Data
          </Button>
        </Panel>
        <Panel title="Audit trail">
          <Table
            compact
            heads={["Action", "Role", "Time"]}
            rows={d.audit.map((a) => [
              a.action,
              a.role,
              new Date(a.created).toLocaleString("en-IN"),
            ])}
          />
        </Panel>
      </div>
    </div>
  );
}
export function Race() {
  const [running, R] = useState(false),
    [rows, L] = useState<string[][]>([]),
    [left, S] = useState<number>(),
    { notice } = useERP();
  async function start() {
    R(true);
    L([]);
    S(undefined);
    try {
      const { run } = await request("race", {});
      const results = await Promise.allSettled(
        ["A", "B"].map((who) => request("test", { run, who })),
      );
      L(
        results.map((r, i) => [
          "Buyer " + (i ? "B" : "A"),
          "700 kg",
          r.status === "fulfilled" ? "Accepted" : "Rejected",
          r.status === "fulfilled" ? r.value.ref : r.reason.message,
        ]),
      );
      S((await request("remaining", { run })).remaining);
    } catch (e) {
      notice(String(e));
    } finally {
      R(false);
    }
  }
  const passed =
    left === 300 &&
    rows.filter((r) => r[2] === "Accepted").length === 1 &&
    rows.some((r) => r[3] === "Insufficient available stock");
  return (
    <div className="stack">
      <Panel title="Two buyers, one stock balance">
        <p>
          Send two simultaneous backend requests for 700 kg each against an
          isolated 1,000 kg lot. PostgreSQL locks the stock row and recalculates
          availability before reserving.
        </p>
        <Button disabled={running} onClick={start}>
          <ShieldCheck />
          {running ? "Processing orders…" : "Run Concurrent Order Test"}
        </Button>
      </Panel>
      {rows.length > 0 && (
        <Panel title="Transaction results">
          <Table
            compact
            heads={["Buyer", "Requested", "Status", "Result"]}
            rows={rows}
          />
          <div className="highlight">
            Remaining available stock · {left} kg{" "}
            {passed && <Tag>No negative inventory · No overselling</Tag>}
          </div>
        </Panel>
      )}
    </div>
  );
}
