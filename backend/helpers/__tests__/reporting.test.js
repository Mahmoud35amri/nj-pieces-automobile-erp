const { computeEvolution, buildMonthlySummary } = require('../reporting');

describe('reporting.computeEvolution', () => {
  test('positive evolution', () => {
    expect(computeEvolution(120, 100)).toEqual({ value: 20, percent: 20 });
  });
  test('negative evolution', () => {
    expect(computeEvolution(80, 100)).toEqual({ value: -20, percent: -20 });
  });
  test('previous is zero -> percent null', () => {
    expect(computeEvolution(100, 0)).toEqual({ value: 100, percent: null });
  });
});

describe('reporting.buildMonthlySummary', () => {
  test('computes gross margin, rate and evolutions', () => {
    const s = buildMonthlySummary({
      totalSales: 1000,
      totalPurchases: 600,
      prevSales: 800,
      prevPurchases: 500,
    });
    expect(s.totalSales).toBe(1000);
    expect(s.totalPurchases).toBe(600);
    expect(s.grossMargin).toBe(400);
    expect(s.marginRate).toBe(40);
    expect(s.salesEvolution).toEqual({ value: 200, percent: 25 });
    expect(s.purchasesEvolution).toEqual({ value: 100, percent: 20 });
    // previous margin = 800 - 500 = 300, current = 400 -> +100 (+33.33%)
    expect(s.marginEvolution.value).toBe(100);
    expect(s.marginEvolution.percent).toBeCloseTo(33.33, 1);
  });

  test('zero sales -> margin rate 0', () => {
    const s = buildMonthlySummary({ totalSales: 0, totalPurchases: 0 });
    expect(s.marginRate).toBe(0);
    expect(s.grossMargin).toBe(0);
  });
});
