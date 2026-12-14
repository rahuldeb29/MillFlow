import { db } from "./db";
import {
  type Party,
  type Doc,
  type Detail,
  type Stock,
  type Movement,
  type Entry,
  defaults,
  day,
  assess,
  price,
  message,
  yieldFor,
  stores,
  catalog,
  item,
  varieties,
  outputs,
  sum,
} from "./model";
import { voucher } from "./tally";
const suppliers =
  "Raju Traders|Sri Venkatesh Agri|Lakshmi Farmers|Anjaneya Rice Co.|Kaveri Agri Exports|Tungabhadra Farms|Siddhi Grains|Hanuman Agro|Krishna FPO|Balaji Produce|Nandi Growers|Deccan Harvest|Kisan Collective|Malnad Agro|Gowda Farms";
const buyers =
  "Sri Balaji Foods|Amar Traders|Ganga Rice Mart|Navodaya Traders|Annapurna Foods|Vishal Stores|Srinivas Wholesale|Sree Durga Foods|Cauvery Retail|Namma Market|Kaveri Stores|Kamal Agencies|Meena Enterprises|Sagar Staples|Prakash Foods|Nandini Trading|Ravi Distributors|Vijaya Grocers|Raghav Stores|Surya Provisions";
const brokers =
  "Arun Rao|Gopal Shetty|Suresh Patel|Kiran Reddy|Prasad Joshi|Sanjay Kumar|Mohan Nayak|Deepa Rao";
export async function seed(space: string) {
  const parties: Party[] = [],
    docs: Doc[] = [],
    stocks: Stock[] = [],
    moves: Movement[] = [],
    entries: Entry[] = [];
  for (const [kind, source, prefix] of [
    ["Buyer", buyers, "B"],
    ["Supplier", suppliers, "S"],
    ["Broker", brokers, "A"],
  ]) {
    source.split("|").forEach((name, i) => {
      const local = i % 3 !== 1,
        opening = kind === "Buyer" ? 65000 + i * 4500 : 0;
      parties.push({
        id: space + "-" + prefix + i,
        name,
        kind,
        ceiling: kind === "Buyer" ? (i === 19 ? 160000 : 3500000) : 0,
        balance: opening,
        info: {
          opening,
          gst: (local ? "29" : "36") + "DEMO" + prefix + (1000 + i) + "X1Z0",
          state: local ? "29 · Karnataka" : "36 · Telangana",
          address:
            i + 1 + ", Market Road, " + (local ? "Raichur" : "Hyderabad"),
          phone: "+91 00000 " + String(i).padStart(5, "0"),
        },
      });
    });
  }
  function doc(
    p: Party,
    kind: string,
    ref: string,
    date: string,
    status: string,
    data: Detail,
    parentId?: string,
  ) {
    const d = {
      id: space + "-" + ref,
      partyId: p.id,
      kind,
      ref,
      date,
      status,
      data,
      parentId,
    };
    docs.push(d);
    return d;
  }
  function post(
    p: Party,
    ref: string,
    date: string,
    kind: string,
    amount: number,
  ) {
    p.balance = sum([p.balance, amount]);
    entries.push({ partyId: p.id, ref, date, kind, amount });
  }
  function stock(product: string, store: string, lot = "") {
    const s = {
      id: space + "-ST" + String(stocks.length).padStart(3, "0"),
      product,
      store,
      lot,
      qty: 0,
      held: 0,
    };
    stocks.push(s);
    return s;
  }
  function move(
    s: Stock,
    ref: string,
    date: string,
    kind: string,
    qty: number,
    held = 0,
  ) {
    s.qty = sum([s.qty, qty]);
    s.held = sum([s.held, held]);
    moves.push({ stockId: s.id, ref, date, kind, qty, held });
  }
  const finished = catalog.slice(5).map((p, i) => {
    const s = stock(
      p,
      stores[i < 5 ? (i === 2 || i === 4 ? 0 : 1) : i < 13 ? 3 : 0],
    );
    move(
      s,
      "OPEN",
      day(-50),
      "Opening stock",
      [
        117000, 89600, 51400, 47000, 65000, 8200, 1500, 1200, 630, 420, 90, 590,
        12500, 120, 310,
      ][i],
    );
    return s;
  });
  const lots: Doc[] = [],
    q = { moisture: 16, matter: 1, damaged: 0.3, discolored: 0.2, other: 0 };
  for (let i = 0; i < 25; i++) {
    const p = parties[20 + ((24 - i) % 15)],
      v = (24 - i) % 5,
      ref = "PPL-0" + (230 + i),
      date = day(i < 16 ? i - 34 : Math.min(i - 22, 0)),
      net = [28500, 30200, 24800, 27000, 31900, 36200, 22400][(24 - i) % 7],
      rate = item(catalog[v]).rate * 100,
      store = stores[i % 4 ? 2 : 0];
    const data: Detail = {
      broker: parties[35 + (i % 8)].name,
      variety: varieties[v],
      vehicle: "KA 36 AB " + (7000 + i),
      gross: net + 6200,
      tare: 6200,
      net,
      bags: net / 50,
      rate,
      freight: 3300,
      brokerage: 1200,
      store,
    };
    if (i !== 22 && i !== 23) {
      const raw = stock(catalog[v], store, ref);
      Object.assign(data, q, assess(net, rate, 3300, 1200, q, defaults), {
        raw: raw.id,
      });
      move(raw, ref, date, "Procurement", net);
      post(p, ref, date, "Purchase", data.total!);
    }
    lots.push(
      doc(p, "Lot", ref, date, data.raw ? "Approved" : "Lab pending", data),
    );
  }
  for (let i = 0; i < 12; i++) {
    const lot = lots[i * 2 - (i === 11 ? 1 : 0)],
      input = lot.data.net! - 1000,
      out = yieldFor(input),
      ref = "MB-0" + (117 + i),
      date = day([-26, -22, -15, -6, -5, -4, -3, -2, -1, 0, 0, 0][i]);
    const variation = [350, 420, -230, 275, 125, 540, -145][i % 7];
    out[0] = sum([out[0], variation]);
    out[8] = sum([out[8], -variation]);
    const done = i < 10;
    doc(
      parties.find((p) => p.id === lot.partyId)!,
      "Batch",
      ref,
      date,
      done ? "Completed" : "In progress",
      {
        lot: lot.ref,
        raw: lot.data.raw,
        variety: lot.data.variety,
        input,
        line: "Line 0" + ((i % 2) + 1),
        out,
        ...(done ? { completed: date } : {}),
      },
      lot.id,
    );
    if (done) {
      move(
        stocks.find((x) => x.id === lot.data.raw)!,
        ref,
        date,
        "Milling input",
        -input,
      );
      out
        .slice(0, -1)
        .forEach((x, j) =>
          move(
            j
              ? finished[4 + j]
              : finished[varieties.indexOf(lot.data.variety!)],
            ref,
            date,
            j ? outputs[j] : "Head rice",
            x,
          ),
        );
    }
  }
  function notify(p: Party, event: keyof typeof defaults.templates, d: Doc) {
    doc(
      p,
      "Message",
      "WA-" + (1000 + docs.length),
      d.date,
      "Simulated",
      message(
        event,
        p,
        d.data.order && event === "Dispatch" ? d.data.order : d.ref,
        d.data,
        defaults,
      ),
      d.id,
    );
  }
  for (let i = 0; i < 30; i++) {
    const p = parties[i % 19],
      s = finished[i % 5],
      qty = 1500 + (i % 6) * 750,
      ref = "SO-0" + (429 + i),
      date = day(
        -[29, 26, 21, 17, 13, 11, 9, 8, 6, 5, 4, 3, 2, 1, 0][Math.min(14, i)],
      ),
      status =
        i < 10
          ? "Dispatched"
          : i === 16
            ? "Cancelled"
            : i === 17
              ? "Draft"
              : i % 3
                ? "Confirmed"
                : "Ready for dispatch";
    const data: Detail = {
      ...price(
        [{ stock: s.id, qty, rate: item(s.product).rate }],
        stocks,
        p,
        defaults,
      ),
      source: "ERP",
      address: p.info.address,
      terms: "15 days",
      due: i < 10 ? date : day((29 - i) % 7),
    };
    const o = doc(p, "Order", ref, date, status, data);
    if (i === 17) continue;
    move(s, ref, date, "Order reservation", 0, qty);
    notify(p, "Order", o);
    if (i === 16) {
      move(s, ref, date, "Cancellation", 0, -qty);
      continue;
    }
    if (i < 15) {
      const inv = "INV-0" + (185 + i);
      const bill = doc(
        p,
        "Invoice",
        inv,
        date,
        "Issued",
        { ...data, order: ref },
        o.id,
      );
      data.invoice = inv;
      post(p, inv, date, "Sales", data.total!);
      notify(p, "Invoice", bill);
    }
    if (i < 10) {
      const ship = doc(
        p,
        "Dispatch",
        "GP-0" + (345 + i),
        date,
        "Dispatched",
        {
          order: ref,
          kg: qty,
          vehicle: "KA 36 CD " + (5900 + i),
          driver: "Manoj Rao",
          contact: "0000000000",
          destination: p.info.address,
          lr: "LR-" + (290 + i),
          transporter: "Deccan Freight",
        },
        o.id,
      );
      move(s, ref, date, "Dispatch", -qty, -qty);
      notify(p, "Dispatch", ship);
    }
  }
  for (let i = 0; i < 6; i++) {
    post(parties[i], "RC-10" + i, day(), "Receipt", -35000);
    post(parties[20 + i], "PY-10" + i, day(), "Payment", -165000);
  }
  post(parties[0], "CN-101", day(), "Credit note", -1000);
  post(parties[0], "DN-101", day(), "Debit note", 500);
  const jobs = docs
    .filter((d) => d.kind === "Invoice")
    .slice(0, 3)
    .map((d, i) => ({
      id: space + "-" + d.ref,
      ref: d.ref,
      xml: voucher("Sales", d.ref, d.date, parties[i], d.data, defaults),
      status: ["Simulated sync", "XML generated", "Ready for export"][i],
      detail: "Seed example • no live submission",
    }));
  const withSpace = <T>(rows: T[]) => rows.map((x) => ({ ...x, space }));
  await db.$transaction(
    async (tx) => {
      await tx.workspace.create({ data: { id: space, settings: defaults } });
      await tx.party.createMany({ data: withSpace(parties) });
      await tx.stock.createMany({ data: withSpace(stocks) });
      await tx.doc.createMany({ data: docs });
      await tx.movement.createMany({ data: moves });
      await tx.entry.createMany({ data: entries });
      await tx.job.createMany({ data: withSpace(jobs) });
    },
    { timeout: 20000 },
  );
  return space;
}
