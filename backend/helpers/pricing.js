// Pure pricing logic (F5 — calcul automatique du prix de vente par marge).
// No DB access here so it can be unit-tested in isolation.

/** Round to 2 decimals, returning a Number. */
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/**
 * Resolve the effective margin rate (%) for a product following the priority:
 * product-specific margin > category margin > global margin > 0.
 * @param {{ productMargin?: number|null, categoryMargin?: number|null, globalMargin?: number|null }} opts
 * @returns {number} margin rate in percent
 */
const resolveEffectiveMargin = ({ productMargin, categoryMargin, globalMargin } = {}) => {
  const candidates = [productMargin, categoryMargin, globalMargin];
  for (const value of candidates) {
    if (value !== null && value !== undefined && value !== '') {
      return Number(value);
    }
  }
  return 0;
};

/**
 * Sale price = purchase price x (1 + margin/100), rounded to 2 decimals.
 * @param {number} purchasePrice
 * @param {number} marginRate percent
 * @returns {number}
 */
const computeSalePrice = (purchasePrice, marginRate) => {
  const pa = Number(purchasePrice) || 0;
  const margin = Number(marginRate) || 0;
  return round2(pa * (1 + margin / 100));
};

/** True when a (manually set) sale price is strictly below the purchase price. */
const isPriceBelowCost = (salePrice, purchasePrice) =>
  Number(salePrice) < Number(purchasePrice);

module.exports = { round2, resolveEffectiveMargin, computeSalePrice, isPriceBelowCost };
