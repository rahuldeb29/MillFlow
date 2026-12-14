import { useEffect, useState } from "react";
import {
  Wheat,
  ShoppingBag,
  Store,
  History,
  Wallet,
  ArrowUpRight,
  Plus,
  Minus,
  LogOut,
} from "lucide-react";
import { Button, Logo, Tag, useERP, by } from "./shared";
import { Ledger } from "./records";
import { Credit } from "./forms";
import {
  type Line,
  available,
  credit,
  day,
  fmt,
  item,
  money,
  price,
} from "@/lib/model";
export function Mobile() {
  const { d, busy, save } = useERP(),
    [tab, T] = useState(-1),
    [cart, C] = useState<Line[]>([]),
    [q, Q] = useState(""),
    [grade, G] = useState(""),
    [detail, D] = useState(""),
    [last, L] = useState("");
  const p = d.parties[0],
    stocks = d.stocks.filter(
      (s) => item(s.product).category === "Finished rice",
    ),
    grades = Array.from(new Set(stocks.map((x) => item(x.product).grade)));
  const [address, A] = useState(p.info.address);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);
  const value = price(cart, stocks, p, d.settings);
  const set = (id: string, qty: number) =>
    C([
      ...cart.filter((l) => l.stock !== id),
      ...(qty > 0
        ? [
            {
              stock: id,
              qty,
              rate: item(stocks.find((s) => s.id === id)!.product).rate,
            },
          ]
        : []),
    ]);
  const stocksShown = stocks.filter((s) =>
    tab === 1
      ? cart.some((l) => l.stock === s.id)
      : s.product.toLowerCase().includes(q.toLowerCase()) &&
        (!grade || item(s.product).grade === grade),
  );
  async function confirm() {
    const ref = await save("order", {
      mobile: true,
      partyId: p.id,
      lines: cart,
      terms: "15 days",
      address,
      due: day(2),
    });
    if (ref) {
      C([]);
      L(ref);
      T(2);
      window.parent.postMessage("ordered", location.origin);
    }
  }
  return (
    <div className="mobile">
      {tab === -1 ? (
        <div className="login stack">
          <Logo />
          <div className="grain">
            <Wheat size={78} strokeWidth={1.45} />
          </div>
          <div>
            <h1>Welcome back</h1>
            <p>Order directly from Shree Lakshmi Rice Mills.</p>
          </div>
          <label>
            Demo buyer
            <input readOnly value={p.name} />
          </label>
          <label>
            Demo PIN
            <input readOnly type="password" value="1234" />
          </label>
          <Button onClick={() => T(0)}>Sign in to demo</Button>
          <small>Mobile web preview · Fictional buyer account</small>
        </div>
      ) : (
        <>
          <div className="mobileTop">
            <div className="between">
              <Logo />
              <button aria-label="Sign out" onClick={() => T(-1)}>
                <LogOut size={18} />
              </button>
            </div>
            <strong>{p.name}</strong>
            <div className="between">
              <span>
                Available credit<b>{money(credit(p, d.docs))}</b>
              </span>
              <span>
                Outstanding<b>{money(p.balance)}</b>
              </span>
            </div>
          </div>
          <div className="stack mobileBody">
            <h2>
              {
                [
                  "Available rice",
                  "Shopping cart",
                  "Order history",
                  "My ledger",
                ][tab]
              }
            </h2>
            {tab === 0 && (
              <div className="row">
                <input
                  aria-label="Search varieties"
                  placeholder="Search varieties"
                  value={q}
                  onChange={(e) => Q(e.target.value)}
                />
                <select
                  aria-label="Grade"
                  value={grade}
                  onChange={(e) => G(e.target.value)}
                >
                  <option value="">All grades</option>
                  {grades.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </div>
            )}
            {tab < 2 &&
              stocksShown.map((s) => {
                const l = cart.find((x) => x.stock === s.id),
                  info = item(s.product);
                return (
                  <div className="panel product" key={s.id}>
                    <div className="between">
                      <button
                        className="row"
                        onClick={() => D(detail === s.id ? "" : s.id)}
                      >
                        <i>
                          <Wheat />
                        </i>
                        <span>
                          <strong>{s.product}</strong>
                          <small>
                            {info.grade} · {money(info.rate)}/kg
                          </small>
                        </span>
                      </button>
                      {l ? (
                        <div className="row">
                          <button
                            aria-label="Decrease"
                            onClick={() => set(s.id, l.qty - 50)}
                          >
                            <Minus size={15} />
                          </button>
                          {l.qty} kg
                          <button
                            aria-label="Increase"
                            onClick={() => set(s.id, l.qty + 50)}
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                      ) : (
                        <Button
                          disabled={available(s) < 50}
                          onClick={() => set(s.id, 50)}
                        >
                          Add
                        </Button>
                      )}
                    </div>
                    <small>{fmt(available(s))} kg available</small>
                    {(detail === s.id || tab === 1) && (
                      <p>
                        {s.store} · HSN {info.hsn} · GST{" "}
                        {d.settings.tax[s.product]}% · 50 kg bags
                      </p>
                    )}
                  </div>
                );
              })}
            {tab < 2 && !stocksShown.length && (
              <p>{tab ? "Your cart is empty." : "No varieties found."}</p>
            )}
            {tab === 0 && cart.length > 0 && (
              <Button onClick={() => T(1)}>
                View cart · {money(value.total)}
              </Button>
            )}
            {tab === 1 && cart.length > 0 && (
              <>
                <label>
                  Delivery address
                  <input value={address} onChange={(e) => A(e.target.value)} />
                </label>
                <small>15 days credit · Expected dispatch {day(2)}</small>
                <Credit party={p} lines={cart} />
                <Button disabled={busy} onClick={confirm}>
                  Confirm order · {money(value.total)}
                </Button>
              </>
            )}
            {tab === 2 && (
              <>
                {last && (
                  <div className="highlight">Order {last} confirmed</div>
                )}
                {by(d, "Order").map((x) => {
                  const ship = by(d, "Dispatch").find(
                    (z) => z.data.order === x.ref,
                  );
                  return (
                    <div className="panel" key={x.id}>
                      <div className="between">
                        <strong>{x.ref}</strong>
                        <Tag>{x.status}</Tag>
                      </div>
                      <p>
                        {x.data.rows!.map((l) => l.product).join(", ")} ·{" "}
                        {x.data.kg} kg · {money(x.data.total!)}
                      </p>
                      <small>
                        {ship
                          ? ship.data.vehicle +
                            " · " +
                            ship.data.lr +
                            " · " +
                            ship.date
                          : "Requested dispatch " + x.data.due}
                      </small>
                    </div>
                  );
                })}
              </>
            )}
            {tab === 3 && <Ledger id={p.id} />}
          </div>
          <nav>
            {[Store, ShoppingBag, History, Wallet].map((Icon, i) => (
              <button
                key={i}
                className={tab === i ? "on" : ""}
                onClick={() => T(i)}
              >
                <Icon size={21} />
                {
                  ["Stock", "Cart (" + cart.length + ")", "Orders", "Account"][
                    i
                  ]
                }
              </button>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}
export function Android() {
  return (
    <div className="preview">
      <div className="phone">
        <iframe title="Buyer portal" src="/mobile" />
      </div>
      <div className="stack">
        <Tag>Mobile web proof of concept</Tag>
        <h2>Order from the mill</h2>
        <p>
          Sign in as the demo buyer, add a 50 kg bag and confirm your order. The
          sales register and stock reservations update in the same workspace.
        </p>
        <Button asChild>
          <a href="/mobile" target="_blank">
            Open mobile app <ArrowUpRight />
          </a>
        </Button>
        <small>
          Browser preview only. A native Android APK is outside this demo.
        </small>
      </div>
    </div>
  );
}
