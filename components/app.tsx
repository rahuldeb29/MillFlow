"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  LayoutDashboard,
  Wheat,
  FlaskConical,
  Factory,
  Package,
  ShoppingCart,
  ReceiptText,
  Truck,
  Users,
  BookOpen,
  MessageCircle,
  ChartColumn,
  Settings as Gear,
  Smartphone,
  ShieldCheck,
  PanelLeft,
  Bell,
  Search,
  Building2,
  X,
  ChevronDown,
  ArrowRight,
  Calendar,
  LoaderCircle,
} from "lucide-react";
import { Context, Button, Logo, Tag, by, type Popup } from "./shared";
import { type State, day, mill, roles, can } from "@/lib/model";
import { Records, StockView, DetailView, Ledger } from "./records";
import { Form } from "./forms";
import { Race, Settings, Tally, WhatsApp } from "./extras";
import { Dashboard } from "./dashboard";
import { Mobile, Android } from "./mobile";
import { Landing } from "./landing";
import { request } from "./request";
const nav = [
  ["overview", "Overview", LayoutDashboard],
  ["procurement", "Paddy Procurement", Wheat],
  ["quality", "Quality Lab", FlaskConical],
  ["production", "Milling & Production", Factory],
  ["inventory", "Inventory", Package],
  ["sales", "Sales & Orders", ShoppingCart],
  ["billing", "Billing & GST", ReceiptText],
  ["dispatch", "Dispatch", Truck],
  ["parties", "Party Ledgers", Users],
  ["tally", "TallyPrime", BookOpen],
  ["whatsapp", "WhatsApp Automation", MessageCircle],
  ["reports", "Reports", ChartColumn],
  ["android", "Android Preview", Smartphone],
  ["concurrency", "Stock Concurrency Demo", ShieldCheck],
  ["settings", "Settings", Gear],
] as const;
const labels: Record<string, string> = {
  lot: "New procurement",
  quality: "Quality assessment",
  batch: "New milling batch",
  complete: "Complete batch",
  order: "New sales order",
  dispatch: "Confirm dispatch",
  payment: "Record payment",
  stock: "Stock details",
  ledger: "Party ledger",
  transfer: "Godown transfer",
  detail: "Record details",
  reset: "Reset demo data?",
  cancel: "Cancel order?",
  alerts: "Notifications",
};
const tour = [
  ["procurement", "Save a new arrival using the prefilled weights."],
  ["quality", "Enter the lab readings and review deductions."],
  ["quality", "Approve the lot to add physical paddy stock."],
  ["production", "Complete the batch using the balanced outputs."],
  ["inventory", "Check the new movements in the movement ledger."],
  ["android", "Sign in, add a bag, open Cart and confirm."],
  ["sales", "Open the mobile order. Its quantity is now reserved."],
  ["billing", "Generate the invoice for your new order."],
  ["tally", "Download the sales voucher XML, then continue."],
  ["dispatch", "Dispatch the order and check its simulated message."],
  ["concurrency", "Run the concurrent test and check the remaining balance."],
];
const fiscal = +day().slice(0, 4) - (+day().slice(5, 7) < 4 ? 1 : 0);
export default function App({ initial }: { initial: string }) {
  const [d, set] = useState<State>(),
    [page, P] = useState(initial),
    [popup, M] = useState<Popup>(),
    [busy, B] = useState(false),
    [msg, N] = useState(""),
    [step, S] = useState(-1),
    [year, Y] = useState(fiscal),
    [q, Q] = useState(""),
    [small, F] = useState(false);
  const portal = initial === "mobile",
    tracked = useRef(""),
    guard = useRef(false),
    last = useRef(0);
  const [restored, restore] = useState(false);
  useEffect(() => {
    if (portal) return;
    const raw = sessionStorage.getItem("walkthrough");
    if (raw) {
      const saved = JSON.parse(raw);
      if (initial === saved.page) {
        tracked.current = saved.ref;
        S(saved.step);
        M(saved.popup);
      }
    }
    restore(true);
  }, [initial, portal]);
  useEffect(() => {
    if (!restored || portal || !d) return;
    if (step < 0) sessionStorage.removeItem("walkthrough");
    else
      sessionStorage.setItem(
        "walkthrough",
        JSON.stringify({ step, page, ref: tracked.current, popup }),
      );
  }, [restored, step, page, popup, portal, d]);
  const reading = useRef(false);
  const refresh = useCallback(async () => {
    const id = ++last.current;
    const r = await fetch("/api" + (portal ? "?mobile" : ""), {
      cache: "no-store",
    });
    if (!r.ok) throw Error("Check the PostgreSQL connection");
    const next: State = await r.json();
    if (id === last.current) {
      set(next);
      M((current) => {
        if (!current?.id) return current;
        const records = ["payment", "ledger"].includes(current.name)
          ? next.parties
          : ["transfer", "stock"].includes(current.name)
            ? next.stocks
            : next.docs;
        return records.some((r) => r.id === current.id) ? current : undefined;
      });
    }
    return next;
  }, [portal]);
  useEffect(() => {
    const read = () => {
      // Focus and polling must not supersede the snapshot after a write.
      if (guard.current || reading.current) return;
      reading.current = true;
      refresh()
        .catch((e) => N(e.message))
        .finally(() => {
          reading.current = false;
        });
    };
    read();
    const back = () => {
      P(location.pathname.slice(1) || "home");
      M(undefined);
      S(-1);
    };
    const updated = (event: MessageEvent) => {
      if (event.origin === location.origin && event.data === "ordered") read();
    };
    const timer = setInterval(() => {
      if (!document.hidden && location.pathname !== "/") read();
    }, 12000);
    window.addEventListener("focus", read);
    window.addEventListener("popstate", back);
    window.addEventListener("message", updated);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", read);
      window.removeEventListener("popstate", back);
      window.removeEventListener("message", updated);
    };
  }, [initial, refresh]);
  useEffect(() => {
    if (msg && d) {
      const t = setTimeout(() => N(""), 5000);
      return () => clearTimeout(t);
    }
  }, [msg, d]);
  if (!d)
    return (
      <div className="loading">
        <Logo />
        {msg ? (
          <>
            <p>{msg}</p>
            <Button onClick={() => location.reload()}>Retry</Button>
          </>
        ) : (
          <p>
            <LoaderCircle className="animate-spin" />
            Preparing your demo workspace…
          </p>
        )}
      </div>
    );
  const buyer = d.role === "Buyer";
  const open = (name: string, id?: string) => {
    M({ name, id });
    Q("");
  };
  const go = (p: string) => {
    P(p);
    history.pushState(null, "", "/" + p);
    Q("");
    M(undefined);
    if (innerWidth < 900) F(false);
    window.scrollTo(0, 0);
  };
  function jump(n: number, data = d!) {
    if (n >= tour.length) {
      S(-1);
      go("overview");
      return;
    }
    S(n);
    if (n === 2) return;
    go(tour[n][0]);
    const x = data.docs.find((x) => x.ref === tracked.current);
    if (n === 0) open("lot");
    if (n === 1 && x) open("quality", x.id);
    if (n === 3 && x) open("batch", x.id);
    if (n === 6) {
      const order = by(data, "Order").find((o) => o.data.source === "Mobile");
      if (order) tracked.current = order.ref;
    }
    if (n === 7 && x) open("detail", x.id);
    if (n === 9 && x) open("dispatch", x.id);
  }
  const advance = async () => {
    if (step === 5) {
      const fresh = await refresh();
      if (!by(fresh, "Order").some((o) => o.data.source === "Mobile")) {
        N("Confirm a mobile order first");
        return;
      }
      jump(6, fresh);
    } else jump(step + 1);
  };
  async function save(action: string, input: object, after?: string) {
    if (guard.current) return;
    guard.current = true;
    ++last.current;
    B(true);
    try {
      const { ref } = await request(action, input, crypto.randomUUID(), portal);
      const data = await refresh();
      set(data);
      M(undefined);
      if (!portal) N(ref + " · Saved");
      if (action === "role" || action === "reset") {
        S(-1);
        go("overview");
      } else if (step === 0 && action === "lot") {
        tracked.current = ref;
        jump(1, data);
      } else if ((step === 1 || step === 2) && action === "quality")
        jump(3, data);
      else if (step === 3 && (action === "batch" || action === "complete"))
        jump(4, data);
      else if (step === 7 && action === "invoice") jump(8, data);
      else if (step === 9 && action === "dispatch") go("whatsapp");
      else if (after)
        open(
          after,
          after === "ledger"
            ? popup?.id
            : data.docs.find((x) => x.ref === ref)?.id,
        );
      return ref as string;
    } catch (e) {
      N(e instanceof Error ? e.message : "Operation failed");
    } finally {
      B(false);
      guard.current = false;
    }
  }
  const title = nav.find((x) => x[0] === page)?.[1] || "Overview";
  const role = (
    <label className="role">
      <span>{d.role[0]}</span>
      <strong>
        {d.role === "Admin" ? "Admin" : d.role}
        <small>{d.role === "Admin" ? "Mill Owner" : "Switch role"}</small>
      </strong>
      <ChevronDown size={15} />
      <select
        aria-label="Demo role"
        value={d.role}
        onChange={(e) => save("role", { role: e.target.value })}
      >
        {roles.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
    </label>
  );
  const matches = [
    ...d.docs
      .filter((x) => x.kind !== "Message")
      .map((x) => ({
        label: x.ref + " · " + x.kind,
        id: x.id,
        name: "detail",
      })),
    ...d.parties.map((x) => ({ label: x.name, id: x.id, name: "ledger" })),
    ...d.stocks.map((x) => ({
      label: x.product + " · " + x.store,
      id: x.id,
      name: "stock",
    })),
  ]
    .filter((x) => x.label.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 7);
  const content =
    page === "overview" || page === "reports" ? (
      <Dashboard reports={page === "reports"} />
    ) : page === "android" ? (
      <Android />
    ) : page === "concurrency" ? (
      <Race />
    ) : page === "tally" ? (
      <Tally />
    ) : page === "whatsapp" ? (
      <WhatsApp />
    ) : page === "settings" ? (
      <Settings />
    ) : (
      <Records key={page} />
    );
  const tip = step >= 0 && (
    <div className="guide">
      <span>{step + 1} / 11</span>
      <strong>{tour[step][1]}</strong>
      {[4, 5, 6, 8, 9, 10].includes(step) && (
        <button onClick={advance}>
          {step === 10 ? "Finish" : "Next"} <ArrowRight size={14} />
        </button>
      )}
      <button aria-label="End walkthrough" onClick={() => S(-1)}>
        <X size={17} />
      </button>
    </div>
  );
  return (
    <Context.Provider
      value={{ d, page, go, open, save, busy, notice: N, step, advance, year }}
    >
      {portal ? (
        <Mobile />
      ) : page === "home" ? (
        <Landing />
      ) : buyer ? (
        <>
          <div className="between buyerRole">
            <Tag>Demo Mode</Tag>
            {role}
          </div>
          <Mobile />
        </>
      ) : (
        <div
          className={
            "shell " + (small ? "fold" : "") + (step >= 0 ? " touring" : "")
          }
        >
          <aside>
            <Logo />
            {nav.map(
              ([k, label, Icon], i) =>
                (!["settings", "concurrency"].includes(k) ||
                  d.role === "Admin") && (
                  <div key={k}>
                    {[1, 9, 12].includes(i) && (
                      <small>
                        {i === 1
                          ? "Operations"
                          : i === 9
                            ? "Connections"
                            : "Workspace"}
                      </small>
                    )}
                    <button
                      title={label}
                      className={page === k ? "selected" : ""}
                      onClick={() => {
                        S(-1);
                        go(k);
                      }}
                    >
                      <Icon />
                      <span>{label}</span>
                    </button>
                  </div>
                ),
            )}
            <div className="demoNote">
              <strong>Demo Mode</strong>
              <p>Fictional business data</p>
            </div>
          </aside>
          <main>
            <header>
              <button aria-label="Toggle menu" onClick={() => F(!small)}>
                <PanelLeft size={19} />
              </button>
              <label className="mill">
                <Building2 size={18} />
                <select aria-label="Current mill">
                  <option>{mill}</option>
                </select>
              </label>
              <div className="global">
                <label className="search">
                  <Search size={17} />
                  <input
                    value={q}
                    onChange={(e) => Q(e.target.value)}
                    placeholder="Search lots, parties, invoices…"
                    onKeyDown={(e) => {
                      if (e.key === "Escape") Q("");
                    }}
                  />
                </label>
                {q && (
                  <div className="panel dropdown">
                    {matches.map((x) => (
                      <button key={x.id} onClick={() => open(x.name, x.id)}>
                        {x.label}
                      </button>
                    ))}
                    {!matches.length && "No matches"}
                  </div>
                )}
              </div>
              <label className="fy">
                <Calendar size={16} />
                <select
                  aria-label="Financial year"
                  value={year}
                  onChange={(e) => {
                    Y(+e.target.value);
                    go("reports");
                  }}
                >
                  {[fiscal, fiscal - 1].map((y) => (
                    <option value={y} key={y}>
                      FY {y}–{String(y + 1).slice(2)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                aria-label="Notifications"
                className="bell"
                onClick={() => open("alerts")}
              >
                <Bell size={19} />
              </button>
              {role}
            </header>
            <article>
              {!popup && tip}
              {page !== "overview" && (
                <div className="between pageHeading">
                  <h1>{title}</h1>
                  <Tag>Demo Mode</Tag>
                </div>
              )}
              {content}
            </article>
          </main>
        </div>
      )}
      {popup && (
        <Dialog.Root open onOpenChange={() => M(undefined)}>
          <Dialog.Portal>
            <Dialog.Overlay className="overlay" />
            <Dialog.Content aria-describedby={undefined} className="modal">
              <div className="between modalTitle">
                <Dialog.Title>{labels[popup.name]}</Dialog.Title>
                <Dialog.Close aria-label="Close">
                  <X size={19} />
                </Dialog.Close>
              </div>
              {tip}
              {popup.name === "detail" ? (
                <DetailView id={popup.id!} />
              ) : popup.name === "ledger" ? (
                <Ledger id={popup.id!} />
              ) : popup.name === "stock" ? (
                <StockView id={popup.id!} />
              ) : popup.name === "alerts" ? (
                <div className="stack">
                  {by(d, "Message")
                    .slice(0, 5)
                    .map((x) => (
                      <button
                        key={x.id}
                        onClick={() => go("whatsapp")}
                        className="sub"
                      >
                        {x.data.text} · Simulated
                      </button>
                    ))}
                </div>
              ) : popup.name === "cancel" || popup.name === "reset" ? (
                <div className="stack">
                  <p>
                    {popup.name === "reset"
                      ? "Switch this browser to a fresh demonstration dataset?"
                      : "Release all reservations for this order?"}
                  </p>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      save(popup.name, { id: popup.id, confirm: true })
                    }
                  >
                    Confirm
                  </Button>
                </div>
              ) : (
                can(d.role, popup.name) && (
                  <Form key={popup.name + popup.id} {...popup} />
                )
              )}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </Context.Provider>
  );
}
