// F2 — Branded, printable PDF invoice for NJ Pieces Automobile.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BRAND, drawHeader, drawFooter, loadCompanyLogo } from './pdfCommon';
import { formatDT, formatDate } from '../format';

const STATUS_FR = { pending: 'En attente', paid: 'Payee', cancelled: 'Annulee' };

export const generateInvoicePdf = async (invoice) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const logo = await loadCompanyLogo(invoice.company);

  let y = drawHeader(doc, invoice.company, logo, 'FACTURE');

  // Invoice meta + client block
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Facture N° ${invoice.invoice_number}`, 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Date: ${formatDate(invoice.created_at)}`, 14, y + 5);
  doc.text(`Statut: ${STATUS_FR[invoice.status] || invoice.status}`, 14, y + 10);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Facture a:', pageWidth - 90, y);
  doc.setFont('helvetica', 'normal');
  const clientLines = [
    invoice.client_name || '—',
    invoice.client_address || '',
    invoice.client_phone ? `Tel: ${invoice.client_phone}` : '',
    invoice.client_cin_mf ? `CIN/MF: ${invoice.client_cin_mf}` : '',
    `Code client: C-${String(invoice.client_id || 0).padStart(4, '0')}`,
  ].filter(Boolean);
  clientLines.forEach((line, i) => doc.text(String(line), pageWidth - 90, y + 5 + i * 4.5));

  y += 5 + clientLines.length * 4.5 + 6;

  // Items table
  const body = (invoice.items || []).map((it) => {
    const gross = Number(it.price) * Number(it.quantity);
    const lineTotal = gross - gross * (Number(it.discount) || 0) / 100;
    return [
      it.product_reference || '—',
      it.product_name || '—',
      it.compatibility || '—',
      String(it.quantity),
      formatDT(it.price),
      `${Number(it.discount) || 0}%`,
      formatDT(lineTotal),
    ];
  });

  autoTable(doc, {
    startY: y,
    head: [['Ref.', 'Designation', 'Compatibilite', 'Qte', 'P.U. HT', 'Remise', 'Total HT']],
    body,
    theme: 'striped',
    headStyles: { fillColor: BRAND.dark, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 22 },
      2: { cellWidth: 38 },
      3: { halign: 'center', cellWidth: 12 },
      4: { halign: 'right' },
      5: { halign: 'center', cellWidth: 16 },
      6: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  let afterTable = doc.lastAutoTable.finalY + 6;

  // Totals box (right)
  const boxX = pageWidth - 80;
  const rows = [
    ['Sous-total HT', formatDT(invoice.subtotal)],
    ['Remise totale', formatDT(invoice.discount_total)],
    [`TVA (${Number(invoice.tva_rate || 0)}%)`, formatDT(invoice.tva_amount)],
  ];
  doc.setFontSize(9);
  rows.forEach((r, i) => {
    doc.setFont('helvetica', 'normal');
    doc.text(r[0], boxX, afterTable + i * 5);
    doc.text(r[1], pageWidth - 14, afterTable + i * 5, { align: 'right' });
  });
  const totalY = afterTable + rows.length * 5 + 2;
  doc.setFillColor(...BRAND.accent);
  doc.rect(boxX - 4, totalY - 4, pageWidth - 14 - (boxX - 4), 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('TOTAL TTC', boxX, totalY + 2);
  doc.text(formatDT(invoice.total), pageWidth - 14, totalY + 2, { align: 'right' });
  doc.setTextColor(...BRAND.text);

  // Conditions / payment / signature
  let footY = Math.max(totalY + 16, afterTable + 4);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Mode de paiement:', 14, footY);
  doc.setFont('helvetica', 'normal');
  doc.text(invoice.payment_method || (invoice.company && invoice.company.default_payment_method) || '—', 50, footY);

  const conditions = invoice.conditions || (invoice.company && invoice.company.footer_conditions) || '';
  if (conditions) {
    doc.setFont('helvetica', 'bold');
    doc.text('Conditions:', 14, footY + 6);
    doc.setFont('helvetica', 'normal');
    const wrapped = doc.splitTextToSize(conditions, pageWidth - 90);
    doc.text(wrapped, 14, footY + 11);
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Signature & cachet', pageWidth - 50, footY + 6);

  drawFooter(doc, `Facture ${invoice.invoice_number}`);
  doc.save(`${invoice.invoice_number}.pdf`);
};
