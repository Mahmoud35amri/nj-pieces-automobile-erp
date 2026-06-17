// F3 — Exportable loyal-customer sheet (fiche client).
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BRAND, drawHeader, drawFooter, loadCompanyLogo } from './pdfCommon';
import { formatDT, formatDate } from '../format';

const STATUS_FR = { pending: 'En attente', paid: 'Payee', cancelled: 'Annulee' };

export const generateClientPdf = async (client, company) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const logo = await loadCompanyLogo(company);

  let y = drawHeader(doc, company, logo, 'FICHE CLIENT');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(client.name || '—', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...BRAND.accent);
  doc.text(`Statut: ${client.client_type || 'Standard'}   |   Remise: ${Number(client.discount_rate || 0)}%`, 14, y + 6);
  doc.setTextColor(...BRAND.text);

  // Identity block
  const info = [
    ['Code client', `C-${String(client.id || 0).padStart(4, '0')}`],
    ['Telephone', client.phone || '—'],
    ['Email', client.email || '—'],
    ['Adresse', client.address || '—'],
    ['CIN / MF', client.cin_mf || '—'],
    ['Adhesion', formatDate(client.join_date)],
  ];
  autoTable(doc, {
    startY: y + 11,
    body: info,
    theme: 'plain',
    bodyStyles: { fontSize: 9 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } },
    margin: { left: 14, right: 14 },
  });

  let afterInfo = doc.lastAutoTable.finalY + 4;

  // Loyalty stats
  const stats = client.stats || {};
  const statCards = [
    ['Chiffre d\'affaires', formatDT(stats.totalCA)],
    ['Nombre de factures', String(stats.invoiceCount || 0)],
    ['Panier moyen', formatDT(stats.avgBasket)],
  ];
  autoTable(doc, {
    startY: afterInfo,
    head: [statCards.map((s) => s[0])],
    body: [statCards.map((s) => s[1])],
    theme: 'grid',
    headStyles: { fillColor: BRAND.dark, textColor: 255, fontSize: 8, halign: 'center' },
    bodyStyles: { fontSize: 11, fontStyle: 'bold', halign: 'center' },
    margin: { left: 14, right: 14 },
  });

  let afterStats = doc.lastAutoTable.finalY + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Historique d\'achats', 14, afterStats);

  const history = (client.invoices || []).map((inv) => [
    inv.invoice_number,
    formatDate(inv.created_at),
    STATUS_FR[inv.status] || inv.status,
    formatDT(inv.total),
  ]);
  autoTable(doc, {
    startY: afterStats + 3,
    head: [['N° Facture', 'Date', 'Statut', 'Montant']],
    body: history.length ? history : [['—', '—', '—', '—']],
    theme: 'striped',
    headStyles: { fillColor: BRAND.dark, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 3: { halign: 'right' } },
    margin: { left: 14, right: 14 },
  });

  drawFooter(doc, `Fiche client ${client.name}`);
  doc.save(`fiche-client-${(client.name || 'client').replace(/\s+/g, '_')}.pdf`);
};
