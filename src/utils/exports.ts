import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { BRAND } from '@/config/brand';
import { csvEscape, downloadBlob, formatDate, formatINR } from '@/utils/format';
import type { ApplicationSettings, Customer, Invoice, Quotation } from '@/types/entities';

export async function exportTableToExcel(
  fileName: string,
  sheetName: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = `${BRAND.shortName} by ${BRAND.companyName}`;
  wb.created = new Date();
  const ws = wb.addWorksheet(sheetName.slice(0, 31));

  ws.addRow(headers);
  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF101C32' },
  };

  rows.forEach((r) => {
    ws.addRow(r.map((val) => (typeof val === 'string' ? csvEscape(val).replace(/^"|"$/g, '') : val ?? '')));
  });

  ws.columns.forEach((col, i) => {
    const headerLen = String(headers[i] || '').length;
    col.width = Math.min(42, Math.max(12, headerLen + 6));
  });

  const buffer = await wb.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`
  );
}

export function exportTableToPDF(
  fileName: string,
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(16, 28, 50);
  doc.rect(0, 0, pageWidth, 60, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(`${BRAND.shortName} — ${title}`, 32, 28);
  doc.setFontSize(9);
  doc.setTextColor(200, 215, 235);
  doc.text(subtitle || BRAND.demoNotice, 32, 44);

  autoTable(doc, {
    startY: 78,
    head: [headers],
    body: rows,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 5, textColor: [20, 34, 56] },
    headStyles: { fillColor: [36, 87, 214], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [243, 246, 251] },
    margin: { left: 28, right: 28 },
  });

  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Powered by ${BRAND.companyName} (${BRAND.companyWebsite}) · ${BRAND.demoNotice}`, 28, pageHeight - 18);

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

function addLogoAndHeader(
  doc: jsPDF,
  docType: string,
  docRef: string,
  settings: ApplicationSettings
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(16, 28, 50);
  doc.rect(0, 0, pageWidth, 88, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(settings.businessName || BRAND.shortName, 40, 34);
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(settings.address, 40, 50);
  doc.text(`${settings.phone} | ${settings.email} | Tax Ref: ${settings.taxRef}`, 40, 64);

  doc.setTextColor(56, 217, 245);
  doc.setFontSize(12);
  doc.text(docType.toUpperCase(), pageWidth - 40, 36, { align: 'right' });
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.text(docRef, pageWidth - 40, 54, { align: 'right' });
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(BRAND.shortName, pageWidth - 40, 68, { align: 'right' });
}

export function generateInvoicePDF(
  invoice: Invoice,
  customer: Customer | undefined,
  settings: ApplicationSettings
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  addLogoAndHeader(doc, 'Invoice', invoice.ref, settings);

  doc.setTextColor(20, 34, 56);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Bill To:', 40, 118);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(customer?.companyName || customer?.displayName || 'Customer', 40, 134);
  doc.text(customer?.billingAddress || '', 40, 148);
  doc.text(`${customer?.city || ''} ${customer?.state || ''} ${customer?.postalCode || ''}`.trim(), 40, 162);
  doc.text(`Phone: ${customer?.phone || '—'} | Tax Ref: ${customer?.taxRef || '—'}`, 40, 176);

  doc.setFont('helvetica', 'bold');
  doc.text('Invoice Date:', pageWidth - 180, 118);
  doc.text('Due Date:', pageWidth - 180, 134);
  doc.text('Status:', pageWidth - 180, 150);
  doc.text('Payment Terms:', pageWidth - 180, 166);
  doc.setFont('helvetica', 'normal');
  doc.text(formatDate(invoice.invoiceDate), pageWidth - 40, 118, { align: 'right' });
  doc.text(formatDate(invoice.dueDate), pageWidth - 40, 134, { align: 'right' });
  doc.text(invoice.status, pageWidth - 40, 150, { align: 'right' });
  doc.text(invoice.paymentTerms || 'Net 15', pageWidth - 40, 166, { align: 'right' });

  autoTable(doc, {
    startY: 202,
    head: [['#', 'Item / Description', 'SKU', 'Qty', 'Rate', 'Disc %', 'Tax %', 'Amount']],
    body: invoice.items.map((it, idx) => [
      idx + 1,
      `${it.name}${it.description ? `\n${it.description}` : ''}`,
      it.sku || '—',
      `${it.quantity} ${it.unit}`,
      formatINR(it.unitPricePaise),
      `${it.discountPercent}%`,
      `${it.taxPercent}%`,
      formatINR(it.lineTotalPaise),
    ]),
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 6 },
    headStyles: { fillColor: [36, 87, 214], textColor: 255 },
    columnStyles: { 0: { halign: 'center', cellWidth: 26 }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' } },
    margin: { left: 40, right: 40 },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 420;
  const totalsX = pageWidth - 220;
  const drawRow = (label: string, value: string, y: number, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10 : 9);
    doc.text(label, totalsX, y);
    doc.text(value, pageWidth - 40, y, { align: 'right' });
  };

  drawRow('Gross Amount:', formatINR(invoice.grossAmountPaise), finalY + 26);
  drawRow('Discounts:', `- ${formatINR(invoice.discountTotalPaise)}`, finalY + 42);
  drawRow('Taxable Amount:', formatINR(invoice.taxableAmountPaise), finalY + 58);
  drawRow('Demo Tax:', formatINR(invoice.taxTotalPaise), finalY + 74);
  if (invoice.roundOffPaise !== 0) {
    drawRow('Round-off:', formatINR(invoice.roundOffPaise, true), finalY + 90);
  }
  drawRow('Grand Total:', formatINR(invoice.grandTotalPaise), finalY + 110, true);
  drawRow('Amount Received:', formatINR(invoice.paidAmountPaise), finalY + 128);
  const due = Math.max(0, invoice.grandTotalPaise - invoice.creditNoteTotalPaise - invoice.paidAmountPaise);
  drawRow('Balance Due:', formatINR(due), finalY + 146, true);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(82, 100, 125);
  doc.text('Terms & Notes:', 40, finalY + 180);
  doc.text(doc.splitTextToSize(invoice.notes || settings.invoiceTerms, pageWidth - 80), 40, finalY + 194);

  doc.text('Authorized Signature: _______________________', pageWidth - 230, pageHeight - 64);
  doc.setFontSize(7.5);
  doc.text(`${BRAND.demoNotice} · Generated by ${BRAND.shortName}`, 40, pageHeight - 36);
  doc.text('Powered by Legendary One', 40, pageHeight - 24);
  doc.textWithLink('Legendary One', 83, pageHeight - 24, { url: BRAND.companyWebsite });

  doc.save(`${invoice.ref}.pdf`);
}

export function generateQuotationPDF(
  quotation: Quotation,
  customer: Customer | undefined,
  settings: ApplicationSettings
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  addLogoAndHeader(doc, 'Quotation', `${quotation.ref} (v${quotation.version})`, settings);

  doc.setTextColor(20, 34, 56);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Prepared For:', 40, 118);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(customer?.companyName || customer?.displayName || 'Customer', 40, 134);
  doc.text(customer?.billingAddress || '', 40, 148);
  doc.text(`Phone: ${customer?.phone || '—'} | Email: ${customer?.email || '—'}`, 40, 162);

  doc.setFont('helvetica', 'bold');
  doc.text('Quotation Date:', pageWidth - 190, 118);
  doc.text('Valid Until:', pageWidth - 190, 134);
  doc.text('Status:', pageWidth - 190, 150);
  doc.setFont('helvetica', 'normal');
  doc.text(formatDate(quotation.quotationDate), pageWidth - 40, 118, { align: 'right' });
  doc.text(formatDate(quotation.validUntilDate), pageWidth - 40, 134, { align: 'right' });
  doc.text(quotation.status, pageWidth - 40, 150, { align: 'right' });

  autoTable(doc, {
    startY: 190,
    head: [['#', 'Product / Service', 'SKU', 'Qty', 'Unit Price', 'Tax %', 'Line Total']],
    body: quotation.items.map((it, idx) => [
      idx + 1,
      it.name,
      it.sku || '—',
      `${it.quantity} ${it.unit}`,
      formatINR(it.unitPricePaise),
      `${it.taxPercent}%`,
      formatINR(it.lineTotalPaise),
    ]),
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 6 },
    headStyles: { fillColor: [36, 87, 214], textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 420;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Grand Total: ${formatINR(quotation.grandTotalPaise)}`, pageWidth - 40, finalY + 30, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Taxable: ${formatINR(quotation.taxableAmountPaise)}  |  Demo Tax: ${formatINR(quotation.taxTotalPaise)}`, pageWidth - 40, finalY + 46, { align: 'right' });
  doc.text(`Scope: ${quotation.scopeOfWork || 'Standard CCTV equipment supply & installation'}`, 40, finalY + 76);
  doc.text(`Warranty: ${quotation.warrantySummary || 'Standard demonstration warranty terms'}`, 40, finalY + 92);

  doc.setFontSize(7.5);
  doc.setTextColor(82, 100, 125);
  doc.text(`${BRAND.demoNotice} · Powered by Legendary One`, 40, pageHeight - 24);
  doc.textWithLink('Legendary One', 180, pageHeight - 24, { url: BRAND.companyWebsite });

  doc.save(`${quotation.ref}.pdf`);
}
