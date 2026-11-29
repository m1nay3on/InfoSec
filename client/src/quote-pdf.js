import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import arimoFontUrl from "./assets/fonts/Arimo-Variable.ttf?url";

const OFFICE_TIME_ZONE = "Asia/Manila";
let arimoFontData;

async function loadArimoFontData() {
  if (arimoFontData) return arimoFontData;
  const response = await fetch(arimoFontUrl);
  if (!response.ok) throw new Error("The PDF font could not be loaded.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  arimoFontData = btoa(binary);
  return arimoFontData;
}

function formatMoney(cents, currency) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100);
}

function formatDate(value, includeTime = false) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    ...(includeTime ? { timeStyle: "short" } : {}),
    timeZone: OFFICE_TIME_ZONE,
  }).format(new Date(value));
}

function drawLogo(doc, x, y) {
  doc.setFillColor(41, 88, 55);
  doc.roundedRect(x, y, 14, 14, 2, 2, "F");
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.7);
  const shield = [
    [7, 2], [11, 3.5], [11, 6.7], [10, 9.2],
    [7, 12], [4, 9.2], [3, 6.7], [3, 3.5], [7, 2],
  ];
  for (let index = 1; index < shield.length; index += 1) {
    doc.line(
      x + shield[index - 1][0],
      y + shield[index - 1][1],
      x + shield[index][0],
      y + shield[index][1],
    );
  }
  doc.line(x + 5, y + 7, x + 6.5, y + 8.5);
  doc.line(x + 6.5, y + 8.5, x + 9.5, y + 5.5);

  doc.setFont("Arimo", "bold");
  doc.setFontSize(17);
  doc.setTextColor(41, 72, 49);
  doc.text("secure", x + 19, y + 7);
  const secureWidth = doc.getTextWidth("secure");
  doc.setTextColor(104, 139, 111);
  doc.text("start", x + 19 + secureWidth, y + 7);
  doc.setFont("Arimo", "normal");
  doc.setFontSize(8);
  doc.setTextColor(112, 124, 115);
  doc.text("Cybersecurity consulting", x + 19, y + 12);
}

function addServiceTable(doc, items, startY, currency, margin) {
  autoTable(doc, {
    startY,
    margin: { left: margin, right: margin, bottom: 20 },
    head: [["Code", "Service", "Qty", "Unit price", "Line total"]],
    body: items.length
      ? items.map((item) => [
        item.code,
        item.service,
        `${item.quantity} ${item.unit}`,
        formatMoney(item.unitPriceCents, currency),
        formatMoney(item.lineTotalCents, currency),
      ])
      : [["-", "No services included", "-", "-", "-"]],
    theme: "grid",
    styles: {
      font: "Arimo",
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [57, 70, 61],
      lineColor: [225, 233, 225],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [41, 88, 55],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 19, halign: "left" },
      1: { cellWidth: "auto", halign: "left" },
      2: { cellWidth: 27, halign: "center" },
      3: { cellWidth: 31, halign: "right" },
      4: { cellWidth: 31, halign: "right" },
    },
    didParseCell({ column, cell }) {
      cell.styles.halign = ["left", "left", "center", "right", "right"][column.index];
      cell.styles.valign = "middle";
    },
  });
  return doc.lastAutoTable.finalY;
}

function ensureSpace(doc, y, height, margin) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y + height > pageHeight - margin - 20) {
    doc.addPage();
    return margin;
  }
  return y;
}

export async function downloadQuotePdf(quote) {
  const fontData = await loadArimoFontData();
  const doc = new jsPDF({ format: "a4", unit: "mm" });
  doc.addFileToVFS("Arimo-Variable.ttf", fontData);
  doc.addFont("Arimo-Variable.ttf", "Arimo", "normal");
  doc.addFont("Arimo-Variable.ttf", "Arimo", "bold");
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const right = pageWidth - margin;
  const contentWidth = pageWidth - margin * 2;

  drawLogo(doc, margin, 13);
  doc.setFont("Arimo", "bold");
  doc.setFontSize(15);
  doc.setTextColor(41, 72, 49);
  doc.text("SERVICE QUOTE", right, 17, { align: "right" });
  doc.setFont("Arimo", "normal");
  doc.setFontSize(9);
  doc.setTextColor(89, 105, 93);
  doc.text(quote.quoteNumber, right, 23, { align: "right" });
  doc.setDrawColor(220, 230, 220);
  doc.line(margin, 33, right, 33);

  const detailsY = 40;
  doc.setFillColor(247, 249, 247);
  doc.roundedRect(margin, detailsY, contentWidth, 37, 2, 2, "F");
  doc.setFont("Arimo", "bold");
  doc.setFontSize(8);
  doc.setTextColor(87, 112, 93);
  doc.text("PREPARED FOR", margin + 6, detailsY + 7);
  doc.text("QUOTE DETAILS", margin + 98, detailsY + 7);
  doc.setFont("Arimo", "bold");
  doc.setFontSize(10);
  doc.setTextColor(47, 64, 51);
  doc.text(doc.splitTextToSize(quote.client.company, 85), margin + 6, detailsY + 13);
  doc.setFont("Arimo", "normal");
  doc.setFontSize(8);
  doc.setTextColor(70, 83, 73);
  doc.text(doc.splitTextToSize(`${quote.client.name} | ${quote.client.email}`, 85), margin + 6, detailsY + 19);
  doc.text(`Issued: ${formatDate(quote.quoteDate, true)}`, margin + 98, detailsY + 13);
  doc.text(`Valid until: ${formatDate(quote.validUntil)}`, margin + 98, detailsY + 19);
  doc.text(`Industry: ${quote.client.industry}`, margin + 98, detailsY + 25);
  doc.text(`${quote.client.employees} employees / ${quote.client.devices} devices`, margin + 98, detailsY + 31);

  let y = 86;
  doc.setFont("Arimo", "bold");
  doc.setFontSize(10);
  doc.setTextColor(47, 64, 51);
  doc.text("Phase 1: Quoted services", margin, y);
  y = addServiceTable(doc, quote.lineItems, y + 4, quote.currency, margin) + 7;

  const totals = [
    ["Subtotal", formatMoney(quote.subtotalCents, quote.currency)],
    [`Discount (${quote.discountRate}%)`, formatMoney(quote.discountCents, quote.currency)],
    [`Tax (${quote.taxRate}%)`, formatMoney(quote.taxCents, quote.currency)],
  ];
  y = ensureSpace(doc, y, 30, margin);
  doc.setFont("Arimo", "normal");
  doc.setFontSize(9);
  doc.setTextColor(89, 105, 93);
  totals.forEach(([label, amount]) => {
    doc.text(label, right - 53, y);
    doc.text(amount, right, y, { align: "right" });
    y += 5;
  });
  doc.setDrawColor(220, 230, 220);
  doc.line(right - 58, y - 1, right, y - 1);
  doc.setFont("Arimo", "bold");
  doc.setFontSize(11);
  doc.setTextColor(41, 72, 49);
  doc.text("PHASE 1 TOTAL", right - 53, y + 5);
  doc.text(formatMoney(quote.totalCents, quote.currency), right, y + 5, { align: "right" });
  y += 15;

  if (quote.phase2Items.length) {
    y = ensureSpace(doc, y, 18, margin);
    doc.setFont("Arimo", "bold");
    doc.setFontSize(10);
    doc.setTextColor(47, 64, 51);
    doc.text("Optional Phase 2 (not included in total)", margin, y);
    y = addServiceTable(doc, quote.phase2Items, y + 4, quote.currency, margin) + 7;
    y = ensureSpace(doc, y, 8, margin);
    doc.setFont("Arimo", "bold");
    doc.setFontSize(9);
    doc.setTextColor(89, 105, 93);
    doc.text(`Optional services: ${formatMoney(quote.phase2SubtotalCents, quote.currency)}`, right, y, { align: "right" });
    y += 9;
  }

  if (quote.notes) {
    y = ensureSpace(doc, y, 12, margin);
    doc.setFont("Arimo", "bold");
    doc.setFontSize(9);
    doc.setTextColor(47, 64, 51);
    doc.text("Scope notes", margin, y);
    y += 5;
    doc.setFont("Arimo", "normal");
    doc.setFontSize(8);
    doc.setTextColor(70, 83, 73);
    const lines = doc.splitTextToSize(quote.notes, contentWidth);
    while (lines.length) {
      y = ensureSpace(doc, y, 8, margin);
      const availableLines = Math.max(1, Math.floor((pageHeight - margin - 20 - y) / 4));
      const pageLines = lines.splice(0, availableLines);
      doc.text(pageLines, margin, y);
      y += pageLines.length * 4 + 3;
    }
  }

  const pageCount = doc.internal.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(220, 230, 220);
    doc.line(margin, pageHeight - 14, right, pageHeight - 14);
    doc.setFont("Arimo", "normal");
    doc.setFontSize(7);
    doc.setTextColor(112, 124, 115);
    doc.text("SecureStart | Phase 2 options are excluded from the Phase 1 total.", margin, pageHeight - 9);
    doc.text(`Page ${page} of ${pageCount}`, right, pageHeight - 9, { align: "right" });
  }

  doc.save(`SecureStart-${quote.quoteNumber}.pdf`);
}
