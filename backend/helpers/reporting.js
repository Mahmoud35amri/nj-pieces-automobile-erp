// Pure monthly-report logic (F6 — rapport consolide : bilan + comparaison mois precedent).
// No DB access so it can be unit-tested in isolation.

const { round2 } = require('./pricing');

/**
 * Absolute and relative evolution between a current and a previous value.
 * @returns {{ value: number, percent: number|null }} percent is null when previous is 0.
 */
const computeEvolution = (current, previous) => {
  const cur = Number(current) || 0;
  const prev = Number(previous) || 0;
  const value = round2(cur - prev);
  const percent = prev === 0 ? null : round2(((cur - prev) / prev) * 100);
  return { value, percent };
};

/**
 * Build the consolidated monthly financial summary.
 * achats = COGS (cout des marchandises vendues) ; marge brute = ventes - achats.
 * @param {{ totalSales:number, totalPurchases:number, prevSales?:number, prevPurchases?:number }} d
 */
const buildMonthlySummary = ({ totalSales, totalPurchases, prevSales = 0, prevPurchases = 0 } = {}) => {
  const sales = round2(totalSales || 0);
  const purchases = round2(totalPurchases || 0);
  const grossMargin = round2(sales - purchases);
  const prevMargin = round2((prevSales || 0) - (prevPurchases || 0));
  const marginRate = sales > 0 ? round2((grossMargin / sales) * 100) : 0;
  return {
    totalSales: sales,
    totalPurchases: purchases,
    grossMargin,
    marginRate,
    salesEvolution: computeEvolution(sales, prevSales),
    purchasesEvolution: computeEvolution(purchases, prevPurchases),
    marginEvolution: computeEvolution(grossMargin, prevMargin),
  };
};

module.exports = { computeEvolution, buildMonthlySummary };
