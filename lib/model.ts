import Decimal from "decimal.js";
export const mill = "Shree Lakshmi Rice Mills",
  seller = "Raichur, Karnataka 584101",
  gstin = "29DEMOA1234A1Z0";
export const varieties = ["Sona Masoori", "IR64", "Swarna", "Basmati", "Ponni"];
export const stores = [
  "Main Godown",
  "Finished Goods Warehouse",
  "Raw Paddy Storage",
  "By-Product Warehouse",
];
export const outputs = [
  "Head rice",
  "Broken rice",
  "Bran",
  "Silky bran",
  "Kunda",
  "Nakku",
  "Rejection",
  "Kanki",
  "Husk",
  "Processing loss",
];
export const categories = [
  "Raw paddy",
  "Finished rice",
  "By-products",
  "Empty bags",
  "Packaging materials",
];
export const catalog = [
  ...varieties.map((x) => x + " paddy"),
  ...varieties,
  ...outputs.slice(1, -1),
  "50 kg jute bag",
  "Sealing rolls",
];
export function item(p: string) {
  const i = catalog.indexOf(p),
    cat = i < 5 ? 0 : i < 10 ? 1 : i < 18 ? 2 : i - 15;
  return {
    category: categories[cat],
    grade:
      i < 5
        ? "FAQ"
        : i < 10
          ? ["Premium", "A", "A", "Select", "Premium"][i - 5]
          : "Standard",
    rate: [
      24, 22, 23, 37, 26, 54, 39, 42, 86, 57, 29, 21, 24, 16, 17, 8, 20, 6, 32,
      75,
    ][i],
    unit: i >= 18 ? "pcs" : "kg",
    min: i < 10 ? 5000 : i < 18 ? 750 : 150,
    hsn: i < 10 ? "1006" : i === 17 ? "1213" : "2302",
  };
}
export const roles = [
  "Admin",
  "Procurement Operator",
  "Quality Lab Operator",
  "Dispatch Clerk",
  "Accountant",
  "Sales Representative",
  "Buyer",
];
export const actions: Record<string, number[]> = {
  lot: [1],
  quality: [2],
  batch: [],
  complete: [],
  transfer: [],
  order: [5, 6],
  confirm: [5],
  cancel: [5, 6],
  ready: [3, 5],
  invoice: [4],
  dispatch: [3],
  payment: [4],
  remind: [4],
  settings: [4],
  queue: [4],
  simulate: [4],
  test: [],
  reset: [],
  weigh: [1],
};
export const can = (role: string, a: string) =>
  role === "Admin" || !!actions[a]?.includes(roles.indexOf(role));
export const day = (n = 0) =>
  new Date(Date.now() + 19800000 + n * 86400000).toISOString().slice(0, 10);
export const nice = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
export const fmt = (v: number, d = 2) =>
  v.toLocaleString("en-IN", { maximumFractionDigits: d });
export const money = (v: number) =>
  "₹" +
  v.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  });
export const round = (x: Decimal.Value, places = 2) =>
  new Decimal(x).toDecimalPlaces(places, Decimal.ROUND_HALF_UP).toNumber();
export const sum = (xs: number[]) => Decimal.sum(0, ...xs).toNumber();
export const mul = (a: number, b: number) => round(new Decimal(a).times(b));
export const defaults = {
  allowed: 14,
  freeMatter: 0,
  extra: 0,
  tax: Object.fromEntries(
    catalog.map((p, i) => [p, [5, 0, 0, 5, 5][i - 5] ?? 0]),
  ),
  mapping: {
    Sales: "Rice Sales",
    Purchase: "Paddy Purchase",
    Party: "{party}",
    CGST: "Output CGST",
    SGST: "Output SGST",
    IGST: "Output IGST",
    Freight: "Freight Inward",
    Brokerage: "Brokerage",
    Cash: "Cash",
  },
  templates: {
    Order: "Your order {ref} is confirmed. {kg} kg reserved for {buyer}.",
    Invoice: "Invoice {ref} for {amount} is ready. Thank you, {buyer}.",
    Dispatch:
      "Order {ref} has left the mill on {vehicle}. Destination: {destination}.",
    Reminder:
      "Dear {buyer}, your outstanding balance is {amount}. Please arrange payment.",
  },
};
export type Settings = typeof defaults;
export type Party = {
  id: string;
  name: string;
  kind: string;
  ceiling: number;
  balance: number;
  info: {
    gst: string;
    state: string;
    address: string;
    phone: string;
    opening: number;
  };
};
export type Stock = {
  id: string;
  product: string;
  store: string;
  lot: string;
  qty: number;
  held: number;
};
export type Line = { stock: string; qty: number; rate: number };
export type Quality = {
  moisture: number;
  matter: number;
  damaged: number;
  discolored: number;
  other: number;
};
export function assess(
  net: number,
  rate: number,
  freight: number,
  brokerage: number,
  q: Quality,
  s: Settings,
) {
  const pct = [
    Math.max(0, sum([q.moisture, -s.allowed])),
    Math.max(0, sum([q.matter, -s.freeMatter])),
    q.damaged,
    q.discolored,
    q.other,
    s.extra,
  ];
  const deductions = pct.map((p) => round(new Decimal(net).mul(p).div(100), 3));
  const adjusted = sum([net, -sum(deductions)]),
    purchase = round(new Decimal(adjusted).mul(rate).div(100));
  return {
    deductions,
    adjusted,
    purchase,
    total: sum([purchase, freight, brokerage]),
  };
}
export function price(
  lines: Line[],
  stocks: Stock[],
  party: Party,
  s: Settings,
) {
  const local = party.info.state.startsWith("29");
  const rows = lines.map((l) => {
    const product = stocks.find((x) => x.id === l.stock)!.product;
    const taxable = mul(l.qty, l.rate),
      tax = s.tax[product] || 0;
    const part = round(new Decimal(taxable).mul(tax).div(local ? 200 : 100));
    return {
      ...l,
      product,
      hsn: item(product).hsn,
      taxable,
      tax,
      cgst: local ? part : 0,
      sgst: local ? part : 0,
      igst: local ? 0 : part,
    };
  });
  const totals = (k: "taxable" | "cgst" | "sgst" | "igst" | "qty") =>
    sum(rows.map((r) => r[k]));
  const taxable = totals("taxable"),
    cgst = totals("cgst"),
    sgst = totals("sgst"),
    igst = totals("igst");
  return {
    rows,
    taxable,
    cgst,
    sgst,
    igst,
    total: sum([taxable, cgst, sgst, igst]),
    kg: totals("qty"),
  };
}
export const fractions = [
  0.652, 0.066, 0.056, 0.021, 0.019, 0.013, 0.005, 0.014, 0.134,
];
export function yieldFor(kg: number) {
  const parts = fractions.map((x) => round(new Decimal(x).mul(kg), 3));
  return [...parts, sum([kg, -sum(parts)])];
}
export type Detail = Partial<
  ReturnType<typeof price> &
    ReturnType<typeof assess> &
    Quality & {
      broker: string;
      vehicle: string;
      variety: string;
      store: string;
      gross: number;
      tare: number;
      net: number;
      bags: number;
      rate: number;
      freight: number;
      brokerage: number;
      notes: string;
      raw: string;
      lot: string;
      line: string;
      input: number;
      out: number[];
      terms: string;
      address: string;
      due: string;
      invoice: string;
      source: string;
      order: string;
      driver: string;
      contact: string;
      transporter: string;
      lr: string;
      destination: string;
      text: string;
      event: string;
      attachment: string;
      completed: string;
    }
>;
export type Doc = {
  id: string;
  partyId: string;
  kind: string;
  ref: string;
  date: string;
  status: string;
  data: Detail;
  parentId?: string | null;
};
export type Entry = {
  partyId: string;
  kind: string;
  date: string;
  ref: string;
  amount: number;
};
export type Movement = {
  stockId: string;
  date: string;
  ref: string;
  kind: string;
  qty: number;
  held: number;
};
export type State = {
  role: string;
  settings: Settings;
  parties: Party[];
  docs: Doc[];
  stocks: Stock[];
  moves: Movement[];
  entries: Entry[];
  audit: { role: string; action: string; created: string }[];
  jobs: {
    status: string;
    ref: string;
    xml: string;
    detail: string;
    updated: string;
  }[];
};
export const available = (s: Stock) => sum([s.qty, -s.held]);
export const active = (d: Doc) =>
  d.kind === "Order" && ["Confirmed", "Ready for dispatch"].includes(d.status);
export const commitments = (docs: Doc[], id: string) =>
  sum(
    docs
      .filter(
        (d) =>
          d.partyId === id &&
          d.kind === "Order" &&
          !d.data.invoice &&
          !["Draft", "Cancelled"].includes(d.status),
      )
      .map((d) => d.data.total!),
  );
export const credit = (p: Party, ds: Doc[]) =>
  sum([p.ceiling, -p.balance, -commitments(ds, p.id)]);
export function message(
  event: keyof Settings["templates"],
  p: Party,
  ref: string,
  data: Detail,
  s: Settings,
) {
  const vars: Record<string, string> = {
    buyer: p.name,
    ref,
    amount: money(data.total ?? p.balance),
    kg: String(data.kg || 0),
    vehicle: data.vehicle || "",
    destination: data.destination || "",
  };
  return {
    event,
    order: ref,
    text: s.templates[event].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ""),
    ...(event === "Invoice" ? { attachment: ref + ".pdf" } : {}),
  };
}
