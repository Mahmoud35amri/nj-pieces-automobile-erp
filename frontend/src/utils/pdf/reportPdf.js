// F6 — Branded monthly consolidated report PDF.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BRAND, drawHeader, drawFooter, loadCompanyLogo } from './pdfCommon';
import { formatDT, monthLabel, formatEvolution } from '../format';

export const generateReportPdf = async (report, company) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const logo = await loadCompanyLogo(company);

  let y = drawHeader(doc, company, logo, 'RAPPORT');

  const s = report.summary || {};
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`Rapport mensuel — ${monthLabel(report.month, report.year)}`, 14, y);
  y += 8;

  // Financial summary
  autoTable(doc, {
    startY: y,
    head: [['Indicateur', 'Valeur', 'Evolution vs mois precedent']],
    body: [
      ['Total des ventes', formatDT(s.totalSales), formatEvolution(s.salesEvolution)],
      ['Total des achats (COGS)', formatDT(s.totalPurchases), formatEvolution(s.purchasesEvolution)],
      ['Marge brute', formatDT(s.grossMargin), formatEvolution(s.marginEvolution)],
      ['Taux de marge', `${Number(s.marginRate || 0).toFixed(2)}%`, ''],
      ['Nombre de factures', String(report.invoiceCount || 0), ''],
    ],
    theme: 'grid',
    headStyles: { fillColor: BRAND.dark, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' }, 2: { halign: 'right' } },
    margin: { left: 14, right: 14 },
  });

  let afterSummary = doc.lastAutoTable.finalY + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Detail par produit', 14, afterSummary);

  const byProduct = (report.byProduct || []).map((p) => {
    const revenue = Number(p.revenue) || 0;
    const cost = Number(p.cost) || 0;
    return [
      p.reference || '—',
      p.name || '—',
      p.supplier_name || '—',
      String(p.qty),
      formatDT(revenue),
      formatDT(cost),
      formatDT(revenue - cost),
    ];
  });
  autoTable(doc, {
    startY: afterSummary + 3,
    head: [['Ref.', 'Designation', 'Fournisseur', 'Qte', 'Ventes', 'Cout', 'Marge']],
    body: byProduct.length ? byProduct : [['—', '—', '—', '—', '—', '—', '—']],
    theme: 'striped',
    headStyles: { fillColor: BRAND.dark, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: {
      3: { halign: 'center' },
      4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  drawFooter(doc, `Rapport ${monthLabel(report.month, report.year)}`);
  doc.save(`rapport-${report.year}-${String(report.month).padStart(2, '0')}.pdf`);
};
