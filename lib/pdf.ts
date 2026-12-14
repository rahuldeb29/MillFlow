import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { mill, seller, gstin, nice, fmt, type Party, type Doc } from "./model";
export async function pdf(d: Doc, p: Party) {
  const doc = await PDFDocument.create(),
    page = doc.addPage([595, 842]);
  const regular = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.09, 0.16, 0.14),
    green = rgb(0.02, 0.31, 0.21),
    pale = rgb(0.93, 0.96, 0.94),
    white = rgb(1, 1, 1);
  function bar(y: number, h = 28, color = pale) {
    page.drawRectangle({ x: 32, y: 842 - y - h, width: 531, height: h, color });
  }
  function t(
    label: string,
    x: number,
    y: number,
    size = 10,
    b = false,
    color = ink,
    right = false,
    max = 490,
  ) {
    const font = b ? bold : regular,
      text = label.replace(/[^\x20-\x7e]/g, " ");
    const width = font.widthOfTextAtSize(text, size);
    if (width > max) size *= max / width;
    page.drawText(text, {
      x: x - (right ? font.widthOfTextAtSize(text, size) : 0),
      y: 842 - y,
      font,
      size,
      color,
    });
  }
  const inv = d.kind === "Invoice",
    v = d.data;
  bar(32, 78, green);
  t(mill, 46, 66, 19, true, white);
  t(seller + "   /   GSTIN " + gstin, 46, 88, 9, false, white);
  t(inv ? "TAX INVOICE" : "GATE PASS", 548, 65, 14, true, white, true);
  t(d.ref, 548, 87, 11, true, white, true);
  t("BILL TO / CONSIGNEE", 42, 146, 9, true, green);
  t(p.name, 42, 167, 14, true);
  t(p.info.address, 42, 185);
  t(p.info.state + "   /   GSTIN " + p.info.gst, 42, 201);
  t(nice(d.date), 550, 148, 12, true, green, true);
  t("Order  " + v.order, 550, 169, 10, false, ink, true);
  t("Karnataka  /  29", 550, 190, 9, false, ink, true);
  t(
    "Ship to   " + (v.address || v.destination),
    42,
    222,
    10,
    false,
    ink,
    false,
    503,
  );
  let y = 247;
  if (inv) {
    bar(y);
    const xs = [42, 202, 275, 334, 387, 437, 487, 552];
    function row(values: string[], header = false) {
      values.forEach((val, i) =>
        t(
          val,
          xs[i],
          y + 18,
          header ? 9 : 9.5,
          header,
          header ? green : ink,
          i > 1,
          i === 0 ? 150 : i === 7 ? 62 : 47,
        ),
      );
      y += header ? 30 : 23;
    }
    row(
      [
        "Product",
        "HSN",
        "Qty (kg)",
        "INR/kg",
        "CGST",
        "SGST",
        "IGST",
        "Taxable",
      ],
      true,
    );
    v.rows!.forEach((r) =>
      row([
        r.product + "  (" + r.tax + "%)",
        r.hsn,
        ...[r.qty, r.rate, r.cgst, r.sgst, r.igst, r.taxable].map((n) =>
          fmt(n, 3),
        ),
      ]),
    );
    y += 10;
    bar(y, 1);
    y += 23;
    t("Payment terms", 42, y, 10, true, green);
    t(v.terms!, 42, y + 19, 10, false, ink, false, 230);
    const vals = [v.taxable, v.cgst, v.sgst, v.igst, v.total];
    ["Taxable amount", "CGST", "SGST", "IGST", "Invoice total (INR)"].forEach(
      (label, i) => {
        if (i === 4) bar(y - 17);
        t(label, 325, y, 11, i === 4);
        t(
          vals[i]!.toLocaleString("en-IN", { minimumFractionDigits: 2 }),
          552,
          y,
          11,
          true,
          green,
          true,
        );
        y += 23;
      },
    );
  } else {
    [
      ["Vehicle registration", v.vehicle],
      ["Driver", v.driver],
      ["Contact", v.contact],
      ["Transporter", v.transporter],
      ["Bilty / LR", v.lr],
      ["Destination", v.destination],
      ["Dispatch weight", fmt(v.kg!, 3) + " kg"],
      ["Release status", d.status],
    ].forEach(([k, val], i) => {
      if (i % 2 === 0) bar(y, 41);
      t(k!, 44, y + 26, 11, true, green);
      t(val!, 216, y + 26, 12, false, ink, false, 326);
      y += 41;
    });
    t("Gate officer signature", 42, 734, 10, true);
  }
  bar(702, 1);
  t("Authorised signatory", 548, 734, 10, true, ink, true);
  bar(766, 36);
  t(
    "MILLFLOW ERP    /    DEMONSTRATION ONLY    /    FICTIONAL DATA",
    44,
    788,
    9,
    true,
    green,
  );
  t("1 / 1", 550, 788, 9, false, green, true);
  return doc.save();
}
