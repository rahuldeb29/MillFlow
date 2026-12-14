import { useState } from "react";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";
import {
  Wheat,
  Layers,
  Factory,
  ShoppingCart,
  IndianRupee,
  Wallet,
  ArrowRight,
  TriangleAlert,
  CalendarDays,
  MessageCircle,
  RefreshCw,
  Play,
} from "lucide-react";
import { Button, useERP, Panel, Table, by, findParty, Tag } from "./shared";
import {
  active,
  day,
  fmt,
  money,
  nice,
  available,
  item,
  mill,
  stores,
  sum,
  round,
} from "@/lib/model";
const mt = (kg: number) =>
  (kg / 1000).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const colors = ["#106548", "#77bb76", "#edb755", "#88a7ac", "#dfe5e1"];
export function Dashboard({ reports = false }: { reports?: boolean }) {
  const { d, go, open, advance, year } = useERP(),
    [period, set] = useState("7");
  const lots = by(d, "Lot"),
    ok = lots.filter((x) => x.status === "Approved"),
    batches = by(d, "Batch"),
    done = batches.filter((x) => x.status === "Completed"),
    orders = d.docs.filter(active),
    bills = by(d, "Invoice"),
    buyers = d.parties
      .filter((x) => x.kind === "Buyer" && x.balance > 0)
      .sort((a, b) => b.balance - a.balance),
    rice = d.stocks.filter((s) => item(s.product).category === "Finished rice"),
    today = day(),
    suppliers = d.parties.filter((x) => x.kind === "Supplier" && x.balance > 0);
  const metrics = [
    [
      Wheat,
      "Paddy purchased",
      mt(sum(ok.map((x) => x.data.net!))) + " MT",
      ok.length + " approved lots",
      "procurement",
    ],
    [
      Layers,
      "Available rice",
      mt(sum(rice.map(available))) + " MT",
      mt(sum(rice.map((s) => s.held))) + " MT reserved",
      "inventory",
    ],
    [
      Factory,
      "Today’s production",
      mt(sum(done.filter((b) => b.date === today).map((x) => x.data.out![0]))) +
        " MT",
      "Head rice output",
      "production",
    ],
    [
      ShoppingCart,
      "Pending orders",
      orders.length + " orders",
      mt(sum(orders.map((o) => o.data.kg!))) + " MT committed",
      "sales",
    ],
    [
      IndianRupee,
      "Monthly revenue",
      money(
        sum(
          bills
            .filter((x) => x.date.slice(0, 7) === today.slice(0, 7))
            .map((x) => x.data.taxable!),
        ),
      ),
      "Sales before GST",
      "billing",
    ],
    [
      Wallet,
      "Receivables",
      money(sum(buyers.map((p) => p.balance))),
      buyers.length + " buyers",
      "parties",
    ],
  ] as const;
  const recent = done.slice(0, 10),
    total = sum(recent.map((b) => b.data.input!));
  const recovery = [
    "Head rice",
    "Broken rice",
    "Bran",
    "Other products",
    "Processing loss",
  ].map((name, i) => ({
    name,
    value: total
      ? round(
          (sum(
            recent.map((b) => {
              const o = b.data.out!;
              return i === 3 ? sum(o.slice(3, 9)) : i === 4 ? o[9] : o[i];
            }),
          ) *
            100) /
            total,
          1,
        )
      : 0,
  }));
  const distribution = stores
    .map((name) => ({
      name,
      value: sum(
        d.stocks
          .filter((s) => s.store === name && item(s.product).unit === "kg")
          .map((s) => s.qty),
      ),
    }))
    .sort((a, b) => b.value - a.value);
  const trend = Array.from({ length: +period }, (_, i) => {
    const date = day(i - Number(period) + 1);
    return {
      date: nice(date).slice(0, -3),
      Paddy:
        sum(ok.filter((x) => x.date === date).map((x) => x.data.net!)) / 1000,
      Rice:
        sum(done.filter((x) => x.date === date).map((x) => x.data.out![0])) /
        1000,
      Revenue: sum(
        bills.filter((x) => x.date === date).map((x) => x.data.taxable!),
      ),
    };
  });
  const flags = [
    [
      TriangleAlert,
      "Low stock alerts",
      d.stocks.filter((s) => !s.lot && available(s) < item(s.product).min)
        .length + " below reorder level",
      "inventory",
    ],
    [
      CalendarDays,
      "Upcoming payments",
      money(sum(suppliers.map((p) => p.balance))) + " payable",
      "parties",
    ],
    [RefreshCw, "TallyPrime", d.jobs[0]?.status || "No jobs", "tally"],
    [
      MessageCircle,
      "WhatsApp",
      by(d, "Message").filter((x) => x.date === today).length +
        " simulated today",
      "whatsapp",
    ],
  ] as const;
  const work = [
    ...batches.filter((b) => b.status !== "Completed"),
    ...done,
  ].slice(0, 5);
  const fy = bills.filter(
    (x) => x.date >= year + "-04-01" && x.date < year + 1 + "-04-01",
  );
  return (
    <div className="stack dashboard">
      {!reports && (
        <>
          <div className="between pageHeading">
            <div>
              <h1>
                Good{" "}
                {new Date().getHours() < 12
                  ? "morning"
                  : new Date().getHours() < 17
                    ? "afternoon"
                    : "evening"}
                , {d.role === "Admin" ? "Admin" : d.role}
              </h1>
              <p>Here’s what’s happening at {mill} today.</p>
            </div>
            <div className="row">
              <Tag>Demo Mode</Tag>
              {d.role === "Admin" && (
                <Button onClick={advance}>
                  <Play fill="currentColor" />
                  Explore Interactive Demo
                </Button>
              )}
            </div>
          </div>
          <div className="metrics">
            {metrics.map(([Icon, label, val, note, url]) => (
              <button
                key={label}
                className="panel metric"
                onClick={() => go(url)}
              >
                <span>
                  <i>
                    <Icon />
                  </i>
                  {label}
                </span>
                <strong>{val}</strong>
                <small>{note}</small>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="charts">
        <Panel title="Procurement vs production" cls="trend">
          <select
            aria-label="Chart period"
            value={period}
            onChange={(e) => set(e.target.value)}
          >
            <option value="7">7 days</option>
            <option value="14">14 days</option>
            <option value="30">30 days</option>
          </select>
          <div className="legend">
            <span>Paddy procured</span>
            <span>Rice produced</span> · MT
          </div>
          <div className="plot">
            <ResponsiveContainer>
              <BarChart data={trend} barGap={3} barCategoryGap="19%">
                <CartesianGrid vertical={false} stroke="#e9eeeb" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  fontSize={10}
                  minTickGap={5}
                />
                <YAxis
                  width={30}
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                />
                <Tooltip cursor={{ fill: "#eff6f1" }} />
                <Bar
                  dataKey="Paddy"
                  fill={colors[0]}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="Rice"
                  fill={colors[1]}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Rice recovery" cls="recovery">
          <small>Last {recent.length} completed batches</small>
          <div className="donutBox">
            <div className="donut">
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={recovery}
                    dataKey="value"
                    innerRadius="75%"
                    outerRadius="98%"
                    startAngle={90}
                    endAngle={-270}
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {colors.map((c) => (
                      <Cell key={c} fill={c} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div>
                <strong>{recovery[0].value}%</strong>Head rice
              </div>
            </div>
            <div>
              {recovery.map(({ name, value }, i) => (
                <div className="between" key={name}>
                  <span>
                    <b style={{ background: colors[i] }} />
                    {name}
                  </span>
                  <strong>{value}%</strong>
                </div>
              ))}
            </div>
          </div>
        </Panel>
        <Panel title="Stock by godown" cls="distribution">
          <small>On-hand weight · MT</small>
          {distribution.map(({ name, value }, i) => (
            <div key={name}>
              <div className="between">
                <span>{name}</span>
                <strong>{mt(value)} MT</strong>
              </div>
              <div className="track">
                <div
                  style={{
                    width: (value / distribution[0].value) * 100 + "%",
                    background: ["#146a4d", "#409469", "#80bc73", "#b4d898"][i],
                  }}
                />
              </div>
            </div>
          ))}
        </Panel>
      </div>
      {!reports && (
        <>
          <div className="operations">
            <Panel title="Recent paddy arrivals" link="procurement">
              <Table
                compact
                heads={["Lot no.", "Supplier", "Variety", "Net (MT)", "Status"]}
                rows={lots
                  .slice(0, 5)
                  .map((x) => [
                    x.ref,
                    findParty(d, x).name,
                    x.data.variety,
                    mt(x.data.net!),
                    x.status,
                  ])}
                click={(i) => open("detail", lots[i].id)}
              />
            </Panel>
            <Panel title="Milling batches" link="production">
              <Table
                compact
                heads={["Batch", "Input (MT)", "Recovery", "Status"]}
                rows={work.map((x) => [
                  x.ref,
                  mt(x.data.input!),
                  fmt((x.data.out![0] * 100) / x.data.input!, 1) + "%",
                  x.status,
                ])}
                click={(i) => open("detail", work[i].id)}
              />
            </Panel>
            <Panel title="Pending dispatches" link="dispatch">
              <Table
                compact
                heads={["Order", "Buyer", "Qty (MT)", "Due"]}
                rows={orders
                  .slice(0, 5)
                  .map((x) => [
                    x.ref,
                    findParty(d, x).name,
                    mt(x.data.kg!),
                    x.data.due === today
                      ? "Today"
                      : nice(x.data.due!).slice(0, -3),
                  ])}
                click={(i) => open("detail", orders[i].id)}
              />
            </Panel>
          </div>
          <div className="flags">
            {flags.map(([Icon, title, sub, url]) => (
              <button key={title} onClick={() => go(url)} className="row">
                <i>
                  <Icon />
                </i>
                <span>
                  <strong>{title}</strong>
                  <small>{sub}</small>
                </span>
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
        </>
      )}
      <div className="two">
        <Panel title="Sales revenue · INR">
          <div className="plot">
            <ResponsiveContainer>
              <AreaChart data={trend}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="date" fontSize={11} />
                <YAxis width={65} fontSize={11} />
                <Tooltip />
                <Area
                  dataKey="Revenue"
                  stroke="#117351"
                  fill="#dff3e8"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Outstanding customer balances" link="parties">
          <Table
            compact
            heads={["Buyer", "Outstanding", "Limit"]}
            rows={buyers
              .slice(0, 5)
              .map((p) => [p.name, money(p.balance), money(p.ceiling)])}
          />
        </Panel>
      </div>
      {reports && (
        <>
          <h3>
            Sales register · FY {year}–{year + 1}
          </h3>
          <Table
            heads={[
              "Invoice",
              "Date",
              "Buyer",
              "Taxable",
              "CGST",
              "SGST",
              "IGST",
              "Total",
            ]}
            rows={fy.map((x) => [
              x.ref,
              x.date,
              findParty(d, x).name,
              x.data.taxable,
              x.data.cgst,
              x.data.sgst,
              x.data.igst,
              x.data.total,
            ])}
          />
        </>
      )}
    </div>
  );
}
