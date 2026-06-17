// Front-end mirror of backend/helpers/pricing.js — used for the live price preview
// in the product form (F5). Kept identical to the server logic.

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const resolveEffectiveMargin = ({ productMargin, categoryMargin, globalMargin } = {}) => {
  const candidates = [productMargin, categoryMargin, globalMargin];
  for (const value of candidates) {
    if (value !== null && value !== undefined && value !== '') {
      return Number(value);
    }
  }
  return 0;
};

export const computeSalePrice = (purchasePrice, marginRate) => {
  const pa = Number(purchasePrice) || 0;
  const margin = Number(marginRate) || 0;
  return round2(pa * (1 + margin / 100));
};

export const isPriceBelowCost = (salePrice, purchasePrice) =>
  Number(salePrice) < Number(purchasePrice);
