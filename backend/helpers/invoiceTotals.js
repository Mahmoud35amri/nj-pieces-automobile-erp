// Pure invoice arithmetic (F2 — facture personnalisee : sous-total, remises, TVA, total).
// No DB access so it can be unit-tested in isolation.

const { round2 } = require('./pricing');

/**
 * Net total of a single line after its per-line percentage discount.
 * @param {{ price: number, quantity: number, discount?: number }} item
 * @returns {number}
 */
const computeLineTotal = (item) => {
  const price = Number(item.price) || 0;
  const qty = Number(item.quantity) || 0;
  const discount = Number(item.discount) || 0;
  const gross = price * qty;
  return round2(gross - gross * (discount / 100));
};

/**
 * Consolidated totals for an invoice.
 * subtotal = sum of net lines (HT) ; tva computed on subtotal ; total = subtotal + tva.
 * @param {Array} items
 * @param {number} tvaRate percent (e.g. 19)
 * @returns {{ subtotal: number, discountTotal: number, tvaAmount: number, total: number }}
 */
const computeInvoiceTotals = (items = [], tvaRate = 19) => {
  let subtotal = 0;
  let discountTotal = 0;
  for (const item of items) {
    const price = Number(item.price) || 0;
    const qty = Number(item.quantity) || 0;
    const discount = Number(item.discount) || 0;
    const gross = price * qty;
    subtotal += gross - gross * (discount / 100);
    discountTotal += gross * (discount / 100);
  }
  subtotal = round2(subtotal);
  discountTotal = round2(discountTotal);
  const tvaAmount = round2(subtotal * (Number(tvaRate) || 0) / 100);
  const total = round2(subtotal + tvaAmount);
  return { subtotal, discountTotal, tvaAmount, total };
};

module.exports = { computeLineTotal, computeInvoiceTotals };
