import { type Party, type Detail, type Settings, mill, sum } from "./model";
const esc = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function voucher(
  kind: string,
  ref: string,
  date: string,
  party: Party,
  data: Detail,
  s: Settings,
  company = mill,
) {
  const m = s.mapping,
    name = m.Party.replaceAll("{party}", party.name),
    total = data.total!;
  const sales = kind === "Sales",
    purchase = kind === "Purchase",
    receipt = kind === "Receipt",
    master = kind === "Master";
  const lines: [string, number][] = sales
    ? [
        [name, -total],
        [m.Sales, data.taxable!],
        [m.CGST, data.cgst!],
        [m.SGST, data.sgst!],
        [m.IGST, data.igst!],
      ]
    : purchase
      ? [
          [name, total],
          [m.Purchase, -data.purchase!],
          [m.Freight, -data.freight!],
          [m.Brokerage, -data.brokerage!],
        ]
      : [
          [name, receipt ? total : -total],
          [m.Cash, receipt ? -total : total],
        ];
  if (!master && sum(lines.map((l) => l[1])) !== 0)
    throw Error("Unbalanced voucher");
  const report = master ? "All Masters" : "Vouchers";
  const body = master
    ? `<LEDGER NAME="${esc(name)}" ACTION="Create">
<NAME>${esc(name)}</NAME><PARENT>Sundry ${party.kind === "Buyer" ? "Debtors" : "Creditors"}</PARENT>
<PARTYGSTIN>${esc(party.info.gst)}</PARTYGSTIN></LEDGER>`
    : `<VOUCHER VCHTYPE="${esc(kind)}" ACTION="Create" OBJVIEW="Accounting Voucher View">
<DATE>${date.replaceAll("-", "")}</DATE>
<VOUCHERTYPENAME>${esc(kind)}</VOUCHERTYPENAME>
<VOUCHERNUMBER>${esc(ref)}</VOUCHERNUMBER><REFERENCE>${esc(ref)}</REFERENCE>
${lines
  .filter((l) => l[1])
  .map(
    ([ledger, value]) => `<ALLLEDGERENTRIES.LIST>
<LEDGERNAME>${esc(ledger)}</LEDGERNAME>
<ISDEEMEDPOSITIVE>${value < 0 ? "Yes" : "No"}</ISDEEMEDPOSITIVE>
<AMOUNT>${value.toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>`,
  )
  .join("\n")}
</VOUCHER>`;
  return `<ENVELOPE>
<HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
<BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>${report}</REPORTNAME>
<STATICVARIABLES><SVCURRENTCOMPANY>${esc(company)}</SVCURRENTCOMPANY></STATICVARIABLES>
</REQUESTDESC><REQUESTDATA><TALLYMESSAGE xmlns:UDF="TallyUDF">
${body}
</TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY>
</ENVELOPE>`;
}
