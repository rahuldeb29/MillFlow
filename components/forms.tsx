import { useState } from "react";
import { useForm } from "react-hook-form";
import { Scale, Plus, Trash2 } from "lucide-react";
import {
  Button,
  by,
  useERP,
  parties,
  Options,
  Pairs,
  Tag,
  type Popup,
} from "./shared";
import { request } from "./request";
import {
  type Line,
  type Party,
  day,
  fmt,
  money,
  sum,
  assess,
  price,
  available,
  outputs,
  stores,
  varieties,
  yieldFor,
  credit,
  commitments,
  item,
} from "@/lib/model";
export function Form({ name: a, id }: Popup) {
  const { d, save, busy, step, advance } = useERP();
  const doc = d.docs.find((x) => x.id === id),
    x = doc?.data;
  const lots = by(d, "Lot").filter(
    (l) =>
      l.status === "Approved" &&
      d.stocks.some((s) => s.id === l.data.raw && s.qty > 0),
  );
  const stock = d.stocks.find((s) => s.id === id);
  const eligible = d.stocks.filter(
    (s) => !s.lot && item(s.product).unit === "kg",
  );
  const [lines, L] = useState<Line[]>([
    { stock: eligible[0]?.id, rate: item(eligible[0]?.product).rate, qty: 100 },
  ]);
  const p =
    parties(d, "Buyer").find((p) => p.id.endsWith("-B0")) ?? d.parties[0];
  const broker = parties(d, "Broker")[0]?.name ?? "";
  const { register, watch, setValue, handleSubmit } = useForm({
    defaultValues: {
      id: id || lots[0]?.id,
      partyId: a === "lot" ? parties(d, "Supplier")[0]?.id : p.id,
      broker,
      variety: varieties[0],
      vehicle: a === "dispatch" ? "KA 36 AB 4521" : "KA 36 BR 7820",
      gross: 16200,
      tare: 6200,
      bags: 200,
      rate: 2450,
      freight: 2100,
      brokerage: 750,
      store: stores[2],
      notes: "",
      moisture: 16,
      matter: 1,
      damaged: 0,
      discolored: 0,
      other: 0,
      input: a === "complete" ? (x?.input ?? 0) : 10000,
      out: a === "complete" ? (x?.out ?? yieldFor(0)) : yieldFor(10000),
      line: x?.line || "Line 01",
      date: day(),
      address: p.info.address,
      terms: "15 days",
      due: day(2),
      driver: "Vijay Kumar",
      contact: "0000000000",
      lr: "LR-8601",
      destination: x?.address ?? "",
      kg: x?.kg || 0,
      transporter: "Deccan Freight",
      amount: 1000,
      to: stores.find((t) => t !== stock?.store)!,
      qty: 50,
    },
  });
  const f = watch(),
    person = d.parties.find((y) => y.id === f.partyId)!;
  type Key = keyof typeof f;
  const field = (key: Key, title: string, options?: string[]) => {
    const num = typeof f[key] === "number";
    return (
      <label>
        {title}
        {options ? (
          <select {...register(key)}>
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : (
          <input
            required={key !== "notes"}
            type={
              num ? "number" : key === "date" || key === "due" ? "date" : "text"
            }
            step="any"
            min={num ? 0 : undefined}
            {...register(key, { valueAsNumber: num })}
          />
        )}
      </label>
    );
  };
  const submit = (
    label: string,
    more = {},
    secondary = false,
    after?: string,
  ) => (
    <Button
      type="button"
      disabled={busy}
      variant={secondary ? "outline" : "default"}
      onClick={handleSubmit((v) => save(a, { ...v, ...more }, after))}
    >
      {label}
    </Button>
  );
  const brokers = parties(d, "Broker").map((b) => b.name);
  const choose = (kind: string) => (
    <label>
      {kind}
      <select
        {...register("partyId", {
          onChange: (e) =>
            setValue(
              "address",
              d.parties.find((p) => p.id === e.target.value)!.info.address,
            ),
        })}
      >
        <Options list={parties(d, kind)} />
      </select>
    </label>
  );
  const weight = (tare: boolean) => (
    <Button
      type="button"
      variant="outline"
      onClick={async () =>
        setValue(
          tare ? "tare" : "gross",
          (await request("weigh", { tare })).weight,
        )
      }
    >
      <Scale /> Capture {tare ? "tare" : "weight"}
    </Button>
  );
  if (a === "lot")
    return (
      <div className="stack">
        <div className="fields">
          {choose("Supplier")}
          {field("broker", "Broker", brokers)}
          {field("variety", "Paddy variety", varieties)}
          {field("vehicle", "Vehicle registration")}
          {field("gross", "Gross weight (kg)")}
          {field("tare", "Tare weight (kg)")}
        </div>
        <div className="row">
          {weight(false)}
          {weight(true)}
          <Tag>Simulated weighbridge</Tag>
        </div>
        <div className="highlight">
          Net paddy weight{" "}
          <strong>{fmt(sum([f.gross || 0, -f.tare || 0]), 3)} kg</strong>
        </div>
        <div className="fields">
          {field("bags", "Number of bags")}
          {field("rate", "Rate per quintal (₹)")}
          {field("freight", "Freight (₹)")}
          {field("brokerage", "Brokerage (₹)")}
          {field("store", "Godown", stores)}
          {field("notes", "Notes (optional)")}
        </div>
        {submit("Save procurement", {}, false, "detail")}
      </div>
    );
  if (a === "quality" && !x) return <p>Loading procurement lot…</p>;
  if (a === "quality") {
    const v = assess(
      x!.net!,
      x!.rate!,
      x!.freight!,
      x!.brokerage!,
      f,
      d.settings,
    );
    return (
      <div className="stack">
        <div className="highlight">
          {doc!.ref} · {x!.variety}
          <strong>{fmt(x!.net!)} kg net</strong>
        </div>
        <div className="fields">
          {field("moisture", "Moisture (%)")}
          {field("matter", "Foreign matter (%)")}
          {field("damaged", "Broken / damaged (%)")}
          {field("discolored", "Discolored (%)")}
          {field("other", "Other deduction (%)")}
          <p>
            Allowed moisture {d.settings.allowed}% · Foreign matter{" "}
            {d.settings.freeMatter}%
          </p>
        </div>
        <Pairs
          values={{
            ...Object.fromEntries(
              [
                "Moisture",
                "Foreign matter",
                "Damaged",
                "Discolored",
                "Other",
                "Additional rule",
              ].map((k, i) => [k, fmt(v.deductions[i], 3) + " kg"]),
            ),
            "Payable weight": fmt(v.adjusted, 3) + " kg",
            "Purchase value": money(v.purchase),
            Freight: money(x!.freight!),
            Brokerage: money(x!.brokerage!),
          }}
        />
        <div className="highlight">
          Final payable <strong>{money(v.total)}</strong>
        </div>
        <small>
          Illustrative rules require mill owner approval. Each weight deduction
          rounds half up to 0.001 kg and purchase value to ₹0.01. Approval
          stocks the physical net weight.
        </small>
        <div className="row">
          {step === 1 ? (
            <Button onClick={advance}>Review deductions</Button>
          ) : (
            <>
              {submit("Approve lot", { approve: true })}
              {submit("Reject lot", { approve: false }, true)}
            </>
          )}
        </div>
      </div>
    );
  }
  if (a === "batch" || a === "complete") {
    const lot = a === "batch" ? lots.find((l) => l.id === f.id) : doc;
    if (!lot) return <p>No approved lots with available paddy.</p>;
    const qty = d.stocks.find((r) => r.id === lot.data.raw)!.qty;
    const balance = sum([f.input, -sum(f.out)]);
    return (
      <div className="stack">
        <div className="fields">
          {a === "batch" ? (
            <label>
              Approved lot
              <select {...register("id")}>
                {lots.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.ref} · {l.data.variety}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <strong>{x!.lot}</strong>
          )}
          {field("input", "Paddy input (kg)")}
          {field("date", "Production date")}
          {field("line", "Machine / line")}
        </div>
        <div className="between">
          Available {fmt(qty, 3)} kg{" "}
          <Button
            variant="outline"
            onClick={() => setValue("out", yieldFor(f.input || 0))}
          >
            Estimate outputs
          </Button>
        </div>
        <div className="fields">
          {outputs.map((o, i) => (
            <label key={o}>
              {o} (kg)
              <input
                type="number"
                min="0"
                step=".001"
                {...register(`out.${i}`, { valueAsNumber: true })}
              />
            </label>
          ))}
        </div>
        <Pairs
          values={{
            "Output incl. loss": fmt(sum(f.out), 3) + " kg",
            "Head rice recovery": fmt((f.out[0] / f.input) * 100) + "%",
            "By-product recovery":
              fmt((sum(f.out.slice(1, 9)) / f.input) * 100) + "%",
            "Mass balance":
              balance === 0 ? "Balanced" : fmt(balance, 3) + " kg difference",
          }}
        />
        <div className="row">
          {submit("Complete batch", { finish: true })}
          {a === "batch" && submit("Save in progress", { finish: false }, true)}
        </div>
      </div>
    );
  }
  if (a === "order") {
    const update = (i: number, v: Partial<Line>) =>
      L(lines.map((l, j) => (i === j ? { ...l, ...v } : l)));
    return (
      <div className="stack">
        <div className="fields">
          {choose("Buyer")}
          {field("broker", "Broker", ["", ...brokers])}
        </div>
        {lines.map((l, i) => {
          const s = eligible.find((s) => s.id === l.stock)!;
          return (
            <div key={i} className="sub">
              <label>
                Product · grade · godown
                <select
                  value={l.stock}
                  onChange={(e) =>
                    update(i, {
                      stock: e.target.value,
                      rate: item(
                        eligible.find((r) => r.id === e.target.value)!.product,
                      ).rate,
                    })
                  }
                >
                  {eligible.map((s) => (
                    <option value={s.id} key={s.id}>
                      {s.product} · {item(s.product).grade} · {s.store}
                    </option>
                  ))}
                </select>
              </label>
              <div className="row">
                <label>
                  Quantity (kg)
                  <input
                    type="number"
                    value={l.qty || ""}
                    onChange={(e) => update(i, { qty: +e.target.value })}
                  />
                </label>
                <label>
                  Rate (₹/kg)
                  <input
                    type="number"
                    value={l.rate || ""}
                    onChange={(e) => update(i, { rate: +e.target.value })}
                  />
                </label>
                {lines.length > 1 && (
                  <button
                    aria-label="Remove product"
                    onClick={() => L(lines.filter((_, j) => i !== j))}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
              <small>
                {fmt(available(s))} kg available · {d.settings.tax[s.product]}%
                GST
              </small>
            </div>
          );
        })}
        <button
          className="textBtn"
          onClick={() => {
            const s = eligible.find(
              (s) => !lines.some((l) => l.stock === s.id),
            );
            if (s)
              L([
                ...lines,
                { stock: s.id, qty: 100, rate: item(s.product).rate },
              ]);
          }}
        >
          <Plus />
          Add product
        </button>
        {field("address", "Delivery address")}
        <div className="fields">
          {field("terms", "Payment terms")}
          {field("due", "Expected dispatch")}
        </div>
        <Credit party={person} lines={lines} />
        <div className="row">
          {submit("Confirm order", { lines })}
          {submit("Save draft", { draft: true, lines }, true)}
        </div>
      </div>
    );
  }
  if (a === "dispatch")
    return (
      <div className="stack">
        <div className="highlight">
          {doc?.ref}
          <strong>{fmt(x!.kg!)} kg reserved</strong>
        </div>
        <div className="fields">
          {field("vehicle", "Vehicle number")}
          {field("driver", "Driver")}
          {field("contact", "Driver phone (10 digits)")}
          {field("transporter", "Transporter")}
          {field("kg", "Dispatch weight (kg)")}
          {field("date", "Dispatch date")}
          {field("lr", "Bilty / LR number")}
          {field("destination", "Destination")}
        </div>
        {submit("Confirm dispatch", {}, false, "detail")}
      </div>
    );
  if (a === "transfer")
    return (
      <div className="stack">
        <p>
          {stock?.product} · {stock?.store}
        </p>
        {field("qty", "Transfer quantity")}
        {field(
          "to",
          "Destination",
          stores.filter((t) => t !== stock?.store),
        )}
        {submit("Transfer stock")}
      </div>
    );
  return (
    <div className="stack">
      {field("amount", "Amount (₹)")}
      {submit("Record payment", {}, false, "ledger")}
    </div>
  );
}
export function Credit({ party: p, lines }: { party: Party; lines: Line[] }) {
  const { d } = useERP(),
    value = price(lines, d.stocks, p, d.settings).total;
  return (
    <Pairs
      values={{
        "Credit limit": money(p.ceiling),
        Outstanding: money(p.balance),
        "Unbilled orders": money(commitments(d.docs, p.id)),
        "Proposed incl. GST": money(value),
        "Remaining credit": money(sum([credit(p, d.docs), -value])),
      }}
    />
  );
}
