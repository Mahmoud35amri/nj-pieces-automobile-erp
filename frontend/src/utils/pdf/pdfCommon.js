// Shared PDF helpers (branding header, colors, logo loading) for jsPDF documents.
import { assetUrl } from '../config';

export const BRAND = {
  dark: [30, 41, 59],     // slate-800 (header band)
  accent: [79, 70, 229],  // indigo-600
  light: [241, 245, 249], // slate-100 (table head)
  text: [30, 41, 59],
  muted: [100, 116, 139],
};

// Fetch an image URL and return a data URL (or null on failure).
export const loadImageAsDataURL = async (url) => {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

// Draw the company header band and return the Y position below it.
export const drawHeader = (doc, company, logoDataUrl, documentTitle) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const c = company || { name: 'NJ Pieces Automobile' };

  // Top band
  doc.setFillColor(...BRAND.dark);
  doc.rect(0, 0, pageWidth, 32, 'F');

  let textX = 14;
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', 14, 6, 20, 20);
      textX = 40;
    } catch {
      textX = 14;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(c.name || 'NJ Pieces Automobile', textX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const lines = [c.address, [c.phone, c.email].filter(Boolean).join('  |  '), c.tax_id ? `MF: ${c.tax_id}` : '']
    .filter(Boolean);
  lines.forEach((line, i) => doc.text(String(line), textX, 19 + i * 4));

  // Document title (right)
  doc.setTextColor(...BRAND.accent);
  doc.setFillColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(documentTitle, pageWidth - 14, 16, { align: 'right' });

  doc.setTextColor(...BRAND.text);
  return 42;
};

// Load the company logo (if any) as a data URL.
export const loadCompanyLogo = (company) => loadImageAsDataURL(company && company.logo ? assetUrl(company.logo) : null);

// Footer with page number
export const drawFooter = (doc, note) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(...BRAND.light);
  doc.line(14, pageHeight - 16, pageWidth - 14, pageHeight - 16);
  doc.setFontSize(7);
  doc.setTextColor(...BRAND.muted);
  if (note) doc.text(String(note), 14, pageHeight - 11);
  doc.text('Document genere par l\'ERP NJ Pieces Automobile', pageWidth - 14, pageHeight - 11, { align: 'right' });
};
