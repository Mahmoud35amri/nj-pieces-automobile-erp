const { round2, resolveEffectiveMargin, computeSalePrice, isPriceBelowCost } = require('../pricing');

describe('pricing.round2', () => {
  test('rounds to two decimals', () => {
    expect(round2(12.754)).toBe(12.75);
    expect(round2(12.755)).toBe(12.76);
    expect(round2(8.5 * 1.5)).toBe(12.75);
  });
});

describe('pricing.resolveEffectiveMargin', () => {
  test('prefers product margin over category and global', () => {
    expect(resolveEffectiveMargin({ productMargin: 40, categoryMargin: 30, globalMargin: 50 })).toBe(40);
  });
  test('falls back to category when product margin is null', () => {
    expect(resolveEffectiveMargin({ productMargin: null, categoryMargin: 30, globalMargin: 50 })).toBe(30);
  });
  test('falls back to global when product and category are empty', () => {
    expect(resolveEffectiveMargin({ productMargin: '', categoryMargin: null, globalMargin: 50 })).toBe(50);
  });
  test('returns 0 when nothing configured', () => {
    expect(resolveEffectiveMargin({})).toBe(0);
  });
});

describe('pricing.computeSalePrice', () => {
  test('applies the margin formula', () => {
    expect(computeSalePrice(8.5, 50)).toBe(12.75);
    expect(computeSalePrice(100, 0)).toBe(100);
    expect(computeSalePrice(220, 50)).toBe(330);
  });
  test('handles invalid inputs as zero', () => {
    expect(computeSalePrice(undefined, 50)).toBe(0);
    expect(computeSalePrice(100, undefined)).toBe(100);
  });
});

describe('pricing.isPriceBelowCost', () => {
  test('true when sale price below purchase price', () => {
    expect(isPriceBelowCost(9, 10)).toBe(true);
  });
  test('false when sale price at or above purchase price', () => {
    expect(isPriceBelowCost(10, 10)).toBe(false);
    expect(isPriceBelowCost(15, 10)).toBe(false);
  });
});
