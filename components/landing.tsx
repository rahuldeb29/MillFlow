import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Smartphone,
  LayoutDashboard,
  Factory,
  Package,
  ShoppingCart,
  FlaskConical,
  Wheat,
  Truck,
  ReceiptText,
  ShieldCheck,
  BookOpen,
  Building2,
  Search,
  Bell,
  ChevronDown,
  Calendar,
  Users,
  MessageCircle,
  ChartColumn,
} from "lucide-react";
import { Logo, Button, useERP } from "./shared";
import { Dashboard } from "./dashboard";
import { mill } from "@/lib/model";
function Landscape() {
  return (
    <svg
      className="landscape"
      aria-hidden="true"
      viewBox="0 0 1600 470"
      preserveAspectRatio="none"
    >
      <defs>
        <g id="tree">
          <path d="M0 0Q-25 -14 -4 -65Q7 -91 15 -27Q18 -5 0 0" fill="#618962" />
          <path d="M0 6L1 -59L4 6" fill="#3c6b4e" />
        </g>
        <g id="silo">
          <path
            d="M0 0V-90L32 -109 64 -90V0Z"
            fill="#ecead5"
            stroke="#718b74"
            strokeWidth="1.4"
          />
          <path d="M0 -90L32 -109 64 -90Z" fill="#547861" />
          <path d="M38 0V-90H64V0" fill="#b5c5aa" />
          {Array.from({ length: 11 }, (_, i) => (
            <path
              key={i}
              d={"M0 " + (-i * 8 - 6) + "h64"}
              stroke="#829a81"
              strokeWidth=".8"
            />
          ))}
        </g>
        <g id="stalk">
          <path
            d="M0 170Q4 12 73 0M0 170Q-10 79 -41 60Q-11 81 0 148M0 164Q25 84 60 66Q30 90 0 170"
            fill="#729a4c"
            stroke="#688840"
            strokeWidth="2"
          />
          {Array.from({ length: 10 }, (_, i) => (
            <g
              key={i}
              transform={
                "translate(" +
                (20 + i * 5.5) +
                " " +
                Math.pow(10 - i, 2) * 0.46 +
                ") rotate(" +
                (i * 6 - 35) +
                ")"
              }
            >
              <ellipse rx="3.5" ry="9" cy="-8" fill="#d1a744" />
              <ellipse rx="3.3" ry="9" cy="10" cx="5" fill="#c69737" />
            </g>
          ))}
        </g>
      </defs>
      <path
        fill="#e5eddb"
        d="M0 102Q90 115 180 184T445 240Q610 261 800 331Q1180 211 1275 212T1600 102V470H0Z"
      />
      <path
        fill="#c6dabd"
        d="M0 129Q123 143 226 216T530 283L780 353L1309 255Q1480 180 1600 160V470H0Z"
      />
      <path
        fill="#a2be94"
        d="M0 199Q184 206 336 277L640 348H938Q1386 236 1600 212V470H0Z"
      />
      {Array.from({ length: 55 }, (_, i) => (
        <use
          key={i}
          href="#tree"
          transform={
            "translate(" +
            (i < 28 ? i * 16 : 1600 - (i - 28) * 16) +
            " " +
            (244 + (i % 28) * 3 + Math.sin(i) * 9) +
            ") scale(" +
            (0.38 + 0.26 * Math.cos(i * 1.63)) +
            ")"
          }
        />
      ))}
      <g transform="translate(1370 280) scale(.88)">
        <use href="#silo" x="55" y="-15" />
        <use href="#silo" x="123" y="-4" />
        <path fill="#fffcdf" d="M-45 0V-49L-2 -79H78L126 -51V0" />
        <path d="M-2 -79L41 -49H130L82 -79Z" fill="#396d58" />
        <path fill="#a1b49a" d="M41 -49H126V0H41" />
        <path fill="#506f5b" d="M-20 0V-35H13V0M55 -38h55v12H55" />
        <path
          d="M142 -115V-147H86V-125M65 -119H180"
          stroke="#627a66"
          strokeWidth="3"
          fill="none"
        />
      </g>
      <path
        fill="#ebdf97"
        d="M0 223Q230 230 590 335L1040 350Q1410 241 1600 252V470H0Z"
      />
      {Array.from({ length: 15 }, (_, i) => (
        <path
          key={i}
          d={`M-30 ${238 + i * 18} Q185 ${243 + i * 8} 870 416 M1650 ${254 + i * 20} Q1380 ${249 + i * 9} 750 410`}
          stroke={["#77a466", "#b7c961", "#e9c66b", "#9cb954"][i % 4]}
          fill="none"
          strokeWidth={8 + i * 0.8}
        />
      ))}
      <path
        d="M0 361Q300 254 795 443Q1290 345 1600 296V470H0Z"
        fill="#709858"
      />
      {Array.from({ length: 14 }, (_, i) => (
        <use
          href="#stalk"
          key={i}
          transform={
            "translate(" +
            (i < 7 ? i * 30 : 1600 - (i - 7) * 30) +
            " " +
            (262 + (i % 7) * 22 + Math.cos(i) * 28) +
            ") scale(" +
            (i < 7 ? 1 : -1) +
            " 1) rotate(-17)"
          }
        />
      ))}
    </svg>
  );
}
function Preview() {
  const r = useRef<HTMLDivElement>(null),
    [zoom, Z] = useState(0.75);
  useEffect(() => {
    const ro = new ResizeObserver((e) => Z(e[0].contentRect.width / 1510));
    ro.observe(r.current!);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={r} className="mock" id="overview" style={{ height: zoom * 860 }}>
      <div
        className="shell"
        style={{
          transform: "scale(" + zoom + ")",
          width: 1510,
          height: 900,
          transformOrigin: "top left",
        }}
      >
        <aside>
          <Logo />
          {[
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
          ].map((Icon, i) => (
            <button key={i} className={!i ? "selected" : ""}>
              <Icon />
              {
                [
                  "Overview",
                  "Paddy Procurement",
                  "Quality Lab",
                  "Milling & Production",
                  "Inventory",
                  "Sales & Orders",
                  "Billing & GST",
                  "Dispatch",
                  "Party Ledgers",
                  "TallyPrime",
                  "WhatsApp Automation",
                  "Reports",
                ][i]
              }
            </button>
          ))}
        </aside>
        <main>
          <header>
            <span className="row">
              <Building2 size={18} />
              {mill}
              <ChevronDown size={14} />
            </span>
            <div className="search global">
              <Search size={16} /> Search lots, parties, invoices…
            </div>
            <span className="row">
              <Calendar size={16} />
              FY {useERP().year}–{String(useERP().year + 1).slice(-2)}
            </span>
            <Bell size={18} />
            <span className="role">
              <span>A</span>
              <strong>
                Admin<small>Mill Owner</small>
              </strong>
            </span>
          </header>
          <article>
            <Dashboard />
          </article>
        </main>
      </div>
    </div>
  );
}
export function Landing() {
  const { go, d } = useERP();
  return (
    <div className="landing">
      <nav>
        <Logo />
        <div>
          <a href="#overview">Overview</a>
          <a href="#workflow">Workflow</a>
          <a href="#mobile">Mobile app</a>
          <a href="#integrations">Integrations</a>
        </div>
        <Button onClick={() => go("overview")}>
          Launch demo <ArrowRight />
        </Button>
      </nav>
      <section className="hero">
        <Landscape />
        <div className="heroText">
          <span className="eyebrow">
            <span /> Interactive demo · Fictional business data
          </span>
          <h1>
            One platform.
            <br />
            <em>Your entire rice mill operation.</em>
          </h1>
          <p>
            Manage paddy procurement, quality assessment, milling, inventory,
            sales, dispatch and accounting from a single connected platform.
          </p>
          <div className="row">
            <Button onClick={() => go("overview")}>
              Launch Interactive ERP Demo <ArrowRight />
            </Button>
            <Button variant="outline" asChild>
              <a href="/mobile">
                <Smartphone />
                Explore Mobile Order App
              </a>
            </Button>
          </div>
        </div>
      </section>
      {d.role !== "Buyer" && (
        <div className="frame">
          <Preview />
        </div>
      )}
      <section className="info" id="workflow">
        <h2>From paddy arrival to dispatch</h2>
        <div className="flow">
          {[
            Wheat,
            FlaskConical,
            Factory,
            Package,
            ShoppingCart,
            ReceiptText,
            Truck,
          ].map((Icon, i) => (
            <div key={i}>
              <Icon />
              {
                [
                  "Procure",
                  "Assess quality",
                  "Mill rice",
                  "Store",
                  "Reserve stock",
                  "Invoice",
                  "Dispatch",
                ][i]
              }
            </div>
          ))}
        </div>
      </section>
      <section id="mobile" className="info two">
        <div>
          <Smartphone />
          <h2>Orders from the field</h2>
          <p>
            Buyers check rates, credit and availability, place orders and track
            dispatches in the mobile web preview.
          </p>
          <Button onClick={() => go("android")}>
            Explore Android preview <ArrowRight />
          </Button>
        </div>
        <iframe loading="lazy" title="Mobile ordering" src="/mobile" />
      </section>
      <section id="integrations" className="info two">
        <div>
          <BookOpen />
          <h2>TallyPrime integration</h2>
          <p>Cloud ERP → Local connector → TallyPrime</p>
          <p>
            Review XML vouchers and simulate a sync before validating imports
            with a real company.
          </p>
          <button className="textBtn" onClick={() => go("tally")}>
            View XML exports <ArrowRight />
          </button>
        </div>
        <div>
          <ShieldCheck />
          <h2>Protected reservations</h2>
          <p>
            PostgreSQL locks each stock row while confirming an order. Competing
            orders see only the quantity left after the first reservation.
          </p>
          <button className="textBtn" onClick={() => go("concurrency")}>
            Test concurrent orders <ArrowRight />
          </button>
        </div>
      </section>
      <footer>
        MillFlow ERP · Interactive proof of concept with fictional business data
      </footer>
    </div>
  );
}
