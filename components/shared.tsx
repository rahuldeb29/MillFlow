import { createContext, useContext, useState, type ReactNode } from "react";
import { Download, Search, Wheat, ChevronRight } from "lucide-react";
import { type State, type Doc, type Party, can } from "@/lib/model";
import { Button } from "./ui/button";
export { Button };
export type Popup = { name: string; id?: string };
export type API = {
  d: State;
  page: string;
  go: (p: string) => void;
  open: (name: string, id?: string) => void;
  save: (a: string, x: object, after?: string) => Promise<string | undefined>;
  busy: boolean;
  notice: (x: string) => void;
  step: number;
  advance: () => void;
  year: number;
};
export const Context = createContext<API>(null!);
export const useERP = () => useContext(Context);
export const findParty = (d: State, x: Doc) =>
  d.parties.find((p) => p.id === x.partyId)!;
export const parties = (d: State, kind: string) =>
  d.parties
    .filter((p) => p.kind === kind)
    .sort((a, b) => a.name.localeCompare(b.name));
export function Logo() {
  return (
    <a className="brand" href="/">
      <span>
        <Wheat size={25} />
      </span>
      <strong>
        MillFlow <em>ERP</em>
      </strong>
    </a>
  );
}
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span
      className={
        "tag " +
        (/cancel|reject|failed|low/i.test(String(children))
          ? "red"
          : /pend|await|draft|ready|simulat/i.test(String(children))
            ? "amber"
            : /progress|confirm/i.test(String(children))
              ? "blue"
              : "")
      }
    >
      {children}
    </span>
  );
}
export function download(
  name: string,
  value: string | Uint8Array,
  type = "text/plain",
) {
  const url = URL.createObjectURL(
    new Blob([typeof value === "string" ? value : new Uint8Array(value)], {
      type,
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function Panel({
  title,
  link,
  children,
  cls = "",
}: {
  title: string;
  link?: string;
  children: ReactNode;
  cls?: string;
}) {
  const { go } = useERP();
  return (
    <section className={"panel " + cls}>
      <div className="between">
        <h3>{title}</h3>
        {link && (
          <button className="textBtn" onClick={() => go(link)}>
            View all <ChevronRight size={14} />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
export function Pairs({ values }: { values: Record<string, ReactNode> }) {
  return (
    <div className="pairs">
      {Object.entries(values).map(([k, v]) => (
        <div key={k}>
          <span>{k}</span>
          <strong>{v ?? "—"}</strong>
        </div>
      ))}
    </div>
  );
}
export type Cell = string | number | undefined | null;
export function Table({
  heads,
  rows,
  click,
  actions,
  filter,
  compact = false,
  title = "records",
  extra,
}: {
  heads: string[];
  rows: Cell[][];
  click?: (i: number) => void;
  actions?: (i: number) => ReactNode;
  filter?: number;
  compact?: boolean;
  title?: string;
  extra?: ReactNode;
}) {
  const [q, Q] = useState(""),
    [choice, C] = useState("");
  const data = rows
    .map((r, i) => ({ r, i }))
    .filter(
      ({ r }) =>
        (!choice || r[filter!] === choice) &&
        r.join(" ").toLowerCase().includes(q.toLowerCase()),
    );
  function csv() {
    download(
      title + ".csv",
      "\ufeff" +
        [heads, ...data.map((x) => x.r)]
          .map((r) =>
            r
              .map(
                (v) =>
                  '"' +
                  String(v ?? "")
                    .replace(/^[=+@-]/, "'$&")
                    .replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\r\n"),
      "text/csv",
    );
  }
  return (
    <div className={compact ? "compact" : "panel tablePanel"}>
      {!compact && (
        <div className="toolbar">
          <label className="search">
            <Search size={16} />
            <input
              placeholder={"Search " + title + "…"}
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
          </label>
          {filter !== undefined && (
            <select
              aria-label="Filter"
              value={choice}
              onChange={(e) => C(e.target.value)}
            >
              <option value="">All · {heads[filter]}</option>
              {Array.from(new Set(rows.map((r) => r[filter]))).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          )}
          {extra}
          <Button variant="outline" onClick={csv}>
            <Download /> CSV
          </Button>
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {heads.map((h) => (
                <th key={h}>{h}</th>
              ))}
              {actions && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {data.map(({ r, i }) => (
              <tr
                key={i}
                onClick={() => click?.(i)}
                className={click ? "clickable" : ""}
              >
                {r.map((v, j) => (
                  <td key={j}>
                    {/Status|Quality/.test(heads[j]) ? (
                      <Tag>{v}</Tag>
                    ) : j === 0 && click ? (
                      <button>{v}</button>
                    ) : (
                      (v ?? "—")
                    )}
                  </td>
                ))}
                {actions && (
                  <td onClick={(e) => e.stopPropagation()}>{actions(i)}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!data.length && <p className="empty">No matching records</p>}
      </div>
      {!compact && (
        <small className="count">
          {data.length} of {rows.length} records
        </small>
      )}
    </div>
  );
}
export function Act({
  a,
  id,
  children,
  secondary = false,
  after,
}: {
  a: string;
  id?: string;
  children: ReactNode;
  secondary?: boolean;
  after?: string;
}) {
  const { d, busy, save, open } = useERP();
  if (!can(d.role, a)) return null;
  return (
    <Button
      disabled={busy}
      variant={secondary ? "outline" : "default"}
      onClick={() =>
        ["cancel", "confirm", "ready", "invoice", "remind"].includes(a)
          ? save(a, { id }, after)
          : open(a, id)
      }
    >
      {children}
    </Button>
  );
}
export function Options({ list }: { list: Party[] }) {
  return (
    <>
      {list.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </>
  );
}
export const by = (d: State, kind: string) =>
  d.docs.filter((x) => x.kind === kind);
