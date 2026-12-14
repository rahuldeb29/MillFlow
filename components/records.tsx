import { useState } from "react";
import { Plus, Download, Printer } from "lucide-react";
import {
  Act,
  Button,
  Pairs,
  by,
  findParty,
  download,
  useERP,
  Table,
  Tag,
} from "./shared";
import {
  active,
  fmt,
  money,
  nice,
  sum,
  can,
  available,
  item,
  outputs,
  credit,
  mill,
  gstin,
  seller,
  type Doc,
} from "@/lib/model";
export function Records() {
  const { d, page, open } = useERP(),
    [history, H] = useState(false);
  const orders = by(d, "Order"),
    docs = by(d, "Lot"),
    jobs = by(d, "Batch");
  const detail = (x: Doc) => open("detail", x.id);
  const party = (x: Doc) => findParty(d, x).name;
  const list =
    page === "quality"
      ? [...docs].sort(
          (a, b) =>
            Number(b.status === "Lab pending") -
            Number(a.status === "Lab pending"),
        )
      : docs;
  const stocks = d.stocks.map((s) => ({ ...s, ...item(s.product) }));
  const ordersView =
    page === "dispatch"
      ? orders.filter(active)
      : page === "billing"
        ? orders.filter(
            (o) => !o.data.invoice && (active(o) || o.status === "Dispatched"),
          )
        : orders;
  const bills = by(d, page === "billing" ? "Invoice" : "Dispatch");
  const toggle = (
    <div className="tabs">
      <button className={!history ? "on" : ""} onClick={() => H(false)}>
        {page === "billing" ? "To invoice" : "Dispatch queue"} ·{" "}
        {ordersView.length}
      </button>
      <button className={history ? "on" : ""} onClick={() => H(true)}>
        {page === "billing" ? "Invoice" : "Dispatch"} history · {bills.length}
      </button>
    </div>
  );
  if (page === "procurement" || page === "quality")
    return (
      <Table
        title="lots"
        heads={[
          "Lot no.",
          "Arrival",
          "Supplier",
          "Broker",
          "Variety",
          "Gross kg",
          "Net kg",
          "₹ / q",
          "Quality",
          "Payable",
        ]}
        filter={8}
        rows={list.map((x) => [
          x.ref,
          nice(x.date),
          party(x),
          x.data.broker,
          x.data.variety,
          fmt(x.data.gross!),
          fmt(x.data.net!),
          fmt(x.data.rate!),
          x.status,
          x.status === "Approved" ? money(x.data.total!) : "—",
        ])}
        click={(i) => detail(list[i])}
        actions={(i) =>
          list[i].status === "Lab pending" ? (
            <Act a="quality" id={list[i].id}>
              Assess
            </Act>
          ) : (
            <button onClick={() => detail(list[i])}>Details</button>
          )
        }
        extra={
          <Act a="lot">
            <Plus />
            New Procurement
          </Act>
        }
      />
    );
  if (page === "production")
    return (
      <Table
        title="batches"
        heads={[
          "Batch",
          "Date",
          "Lot",
          "Variety",
          "Machine",
          "Input kg",
          "Head rice kg",
          "Recovery",
          "Status",
        ]}
        filter={8}
        rows={jobs.map(({ ref, date, data: x, status }) => [
          ref,
          nice(date),
          x.lot,
          x.variety,
          x.line,
          fmt(x.input!),
          fmt(x.out![0]),
          fmt((x.out![0] * 100) / x.input!) + "%",
          status,
        ])}
        click={(i) => detail(jobs[i])}
        extra={
          <Act a="batch">
            <Plus />
            New batch
          </Act>
        }
      />
    );
  if (page === "inventory") {
    const moves = d.moves;
    return (
      <div className="stack">
        <div className="tabs">
          <button className={!history ? "on" : ""} onClick={() => H(false)}>
            Stock on hand
          </button>
          <button className={history ? "on" : ""} onClick={() => H(true)}>
            Movement ledger
          </button>
        </div>
        {history ? (
          <Table
            key="moves"
            title="movements"
            heads={[
              "Product",
              "Date",
              "Godown",
              "Reference",
              "Type",
              "Physical Δ",
              "Reserved Δ",
            ]}
            rows={moves.map((m) => {
              const s = stocks.find((s) => s.id === m.stockId)!;
              return [s.product, m.date, s.store, m.ref, m.kind, m.qty, m.held];
            })}
            filter={4}
          />
        ) : (
          <Table
            key="stock"
            title="stock"
            heads={[
              "Product",
              "Grade",
              "Godown",
              "Category",
              "Lot",
              "On hand",
              "Reserved",
              "Available",
              "Unit",
              "Value",
              "Last move",
              "Status",
            ]}
            rows={stocks.map((s) => [
              s.product,
              s.grade,
              s.store,
              s.category,
              s.lot || "—",
              s.qty,
              s.held,
              available(s),
              s.unit,
              money(s.qty * s.rate),
              moves.find((m) => m.stockId === s.id)?.date,
              available(s) < s.min && !s.lot
                ? "Low"
                : s.qty
                  ? "In stock"
                  : "Consumed",
            ])}
            filter={2}
            click={(i) => open("stock", stocks[i].id)}
          />
        )}
      </div>
    );
  }
  if (page === "parties")
    return (
      <Table
        title="parties"
        heads={[
          "Party",
          "Type",
          "GSTIN",
          "State",
          "Contact",
          "Opening",
          "Credit limit",
          "Outstanding",
          "Available credit",
        ]}
        rows={d.parties.map((p) => [
          p.name,
          p.kind,
          p.info.gst,
          p.info.state,
          p.info.phone,
          money(p.info.opening),
          money(p.ceiling),
          money(p.balance),
          p.kind === "Buyer" ? money(credit(p, d.docs)) : "—",
        ])}
        filter={1}
        click={(i) => open("ledger", d.parties[i].id)}
      />
    );
  return (
    <div className="stack">
      {page !== "sales" && toggle}
      {history ? (
        <Table
          key="history"
          title="history"
          heads={[
            "Number",
            "Date",
            "Order",
            "Buyer",
            "Weight (kg)",
            page === "billing" ? "Total" : "Vehicle",
            "Status",
          ]}
          rows={bills.map((x) => [
            x.ref,
            x.date,
            x.data.order,
            party(x),
            x.data.kg,
            page === "billing" ? money(x.data.total!) : x.data.vehicle,
            x.status,
          ])}
          click={(i) => detail(bills[i])}
        />
      ) : (
        <Table
          key="orders"
          title="orders"
          heads={[
            "Order",
            "Buyer",
            "Booked",
            "Products",
            "Weight kg",
            "Total",
            "Dispatch",
            "Source",
            "Invoice",
            "Status",
          ]}
          rows={ordersView.map((x) => [
            x.ref,
            party(x),
            nice(x.date),
            x.data.rows!.map((r) => r.product).join(", "),
            fmt(x.data.kg!),
            money(x.data.total!),
            x.data.due,
            x.data.source,
            x.data.invoice,
            x.status,
          ])}
          filter={9}
          click={(i) => detail(ordersView[i])}
          actions={(i) =>
            page === "dispatch" ? (
              <Act a="dispatch" id={ordersView[i].id}>
                Dispatch
              </Act>
            ) : page === "billing" ? (
              <Act a="invoice" id={ordersView[i].id} after="detail">
                Generate invoice
              </Act>
            ) : (
              <button onClick={() => detail(ordersView[i])}>View</button>
            )
          }
          extra={
            page === "sales" ? (
              <Act a="order">
                <Plus />
                New order
              </Act>
            ) : null
          }
        />
      )}
    </div>
  );
}
export function StockView({ id }: { id: string }) {
  const { d } = useERP(),
    s = d.stocks.find((s) => s.id === id)!;
  return (
    <div className="stack">
      <h2>
        {s.product} · {s.store}
      </h2>
      <Pairs
        values={{
          "On hand": s.qty,
          Reserved: s.held,
          Available: available(s),
          "Indicative value": money(s.qty * item(s.product).rate),
        }}
      />
      {!s.lot && (
        <Act a="transfer" id={id}>
          Transfer stock
        </Act>
      )}
      <h3>Product history · all godowns</h3>
      <Table
        compact
        heads={["Date", "Location", "Type", "Ref", "Physical", "Reserved"]}
        rows={d.moves
          .filter((m) =>
            d.stocks.some((r) => r.id === m.stockId && r.product === s.product),
          )
          .map((m) => [
            m.date,
            d.stocks.find((s) => s.id === m.stockId)!.store,
            m.kind,
            m.ref,
            m.qty,
            m.held,
          ])}
      />
    </div>
  );
}
export function Ledger({ id }: { id: string }) {
  const { d } = useERP(),
    p = d.parties.find((p) => p.id === id)!;
  const entries = d.entries
    .filter((e) => e.partyId === id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const rows = entries.map((e, i) => [
    e.date,
    e.ref,
    e.kind,
    money(e.amount),
    money(
      sum([p.info.opening, ...entries.slice(0, i + 1).map((x) => x.amount)]),
    ),
  ]);
  return (
    <div className="stack">
      <h2>{p.name}</h2>
      <p>
        {p.info.gst} · {p.info.phone}
        <br />
        {p.info.address} · {p.info.state}
      </p>
      <Pairs
        values={{
          Opening: money(p.info.opening),
          Outstanding: money(p.balance),
          "Credit limit": money(p.ceiling),
          "Available credit":
            p.kind === "Buyer" ? money(credit(p, d.docs)) : "—",
        }}
      />
      <Table
        compact
        heads={["Date", "Reference", "Entry", "Amount", "Balance"]}
        rows={rows}
      />
      {p.balance > 0 && (
        <div className="row">
          <Act a="payment" id={id}>
            Record Payment
          </Act>
          {p.kind === "Buyer" && (
            <Act secondary a="remind" id={id}>
              Simulate reminder
            </Act>
          )}
        </div>
      )}
    </div>
  );
}
export function DetailView({ id }: { id: string }) {
  const { d, open, save } = useERP(),
    doc = d.docs.find((x) => x.id === id)!,
    x = doc.data,
    p = findParty(d, doc);
  const [json, J] = useState("");
  const bill = doc.kind === "Invoice",
    gate = doc.kind === "Dispatch";
  const account = {
    number: doc.ref,
    date: doc.date,
    seller: mill,
    gstin,
    buyer: p.name,
    buyerGSTIN: p.info.gst,
    state: p.info.state,
    ...x,
  };
  const act = (a: string, label: string) =>
    can(d.role, a) && (
      <Button
        variant="outline"
        onClick={() =>
          a === "cancel"
            ? open("cancel", id)
            : ["ready", "confirm", "invoice"].includes(a)
              ? save(a, { id }, a === "invoice" ? "detail" : undefined)
              : open(a, id)
        }
      >
        {label}
      </Button>
    );
  return (
    <div className="stack">
      <div className="between">
        <h2>
          {doc.kind} · {doc.ref}
        </h2>
        <Tag>{doc.status}</Tag>
      </div>
      {(bill || gate) && (
        <p>
          {mill} · {seller} · Karnataka 29
          <br />
          GSTIN {gstin} · {nice(doc.date)}
        </p>
      )}
      <strong>
        {p.name} · {p.info.state} · {p.info.gst}
      </strong>
      {x.rows && (
        <>
          <Table
            compact
            heads={[
              "Product",
              "HSN",
              "kg",
              "Rate",
              "Taxable",
              "CGST",
              "SGST",
              "IGST",
            ]}
            rows={x.rows.map((r) => [
              r.product,
              r.hsn,
              r.qty,
              r.rate,
              r.taxable,
              r.cgst,
              r.sgst,
              r.igst,
            ])}
          />
          <div className="highlight">
            Invoice value incl. tax <strong>{money(x.total!)}</strong>
          </div>
        </>
      )}
      {x.out && (
        <>
          <Pairs
            values={{
              "Head rice recovery": fmt((x.out[0] / x.input!) * 100) + "%",
              "By-product recovery":
                fmt((sum(x.out.slice(1, 9)) / x.input!) * 100) + "%",
              "Output incl. loss": fmt(sum(x.out)) + " kg",
            }}
          />
          <Table
            compact
            heads={["Output", "kg"]}
            rows={outputs.map((o, i) => [o, x.out![i]])}
          />
          <small>
            Started {nice(doc.date)} ·{" "}
            {x.completed ? "Completed " + nice(x.completed) : "In progress"}
          </small>
        </>
      )}
      <Pairs
        values={Object.fromEntries(
          Object.entries(x)
            .filter(
              ([k, v]) => typeof v !== "object" && k !== "raw" && v !== "",
            )
            .map(([k, v]) => [k, String(v)]),
        )}
      />
      <div className="row">
        {doc.status === "Lab pending" && act("quality", "Assess quality")}
        {doc.status === "In progress" && act("complete", "Complete batch")}
        {doc.status === "Draft" && act("confirm", "Confirm order")}
        {doc.status === "Confirmed" && act("ready", "Ready for dispatch")}
        {(active(doc) || doc.status === "Draft") &&
          !x.invoice &&
          act("cancel", "Cancel order")}
        {(active(doc) ||
          (doc.kind === "Order" && doc.status === "Dispatched")) &&
          !x.invoice &&
          act("invoice", "Generate invoice")}
        {active(doc) && act("dispatch", "Dispatch")}
        {x.invoice && (
          <Button
            onClick={() =>
              open("detail", d.docs.find((o) => o.ref === x.invoice)?.id)
            }
          >
            View invoice
          </Button>
        )}
        {(bill || gate) && (
          <>
            <Button
              onClick={async () =>
                download(
                  doc.ref + ".pdf",
                  await (await import("@/lib/pdf")).pdf(doc, p),
                  "application/pdf",
                )
              }
            >
              <Download /> Download PDF
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer />
              Print
            </Button>
          </>
        )}
        {bill && (
          <>
            <Button
              variant="outline"
              onClick={() =>
                download(doc.ref + ".json", JSON.stringify(account, null, 2))
              }
            >
              Export accounting data
            </Button>
            {["e-Invoice", "e-Way bill"].map((k) => (
              <button key={k} className="textBtn" onClick={() => J(k)}>
                {k} JSON
              </button>
            ))}
          </>
        )}
      </div>
      {json && (
        <>
          <p>
            Demonstration only. Validate against government schemas before use.
            No official IRN or e-Way bill issued.
          </p>
          <pre>
            {JSON.stringify(
              {
                format: json,
                ...account,
                ...(json === "e-Way bill"
                  ? {
                      transport:
                        d.docs.find(
                          (r) =>
                            r.kind === "Dispatch" && r.data.order === x.order,
                        )?.data ?? "Pending dispatch",
                    }
                  : {}),
              },
              null,
              2,
            )}
          </pre>
        </>
      )}
    </div>
  );
}
