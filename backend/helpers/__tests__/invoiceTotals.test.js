const { computeLineTotal, computeInvoiceTotals } = require('../invoiceTotals');

describe('invoiceTotals.computeLineTotal', () => {
  test('price x quantity with no discount', () => {
    expect(computeLineTotal({ price: 10, quantity: 2, discount: 0 })).toBe(20);
  });
  test('applies a percentage discount', () => {
    expect(computeLineTotal({ price: 100, quantity: 1, discount: 10 })).toBe(90);
    expect(computeLineTotal({ price: 50, quantity: 2, discount: 25 })).toBe(75);
  });
  test('missing fields default to zero', () => {
    expect(computeLineTotal({ price: 10 })).toBe(0);
  });
});

describe('invoiceTotals.computeInvoiceTotals', () => {
  test('single line, 19% TVA', () => {
    const t = computeInvoiceTotals([{ price: 100, quantity: 1, discount: 0 }], 19);
    expect(t.subtotal).toBe(100);
    expect(t.discountTotal).toBe(0);
    expect(t.tvaAmount).toBe(19);
    expect(t.total).toBe(119);
  });

  test('multiple lines with discounts', () => {
    const items = [
      { price: 67.5, quantity: 2, discount: 0 },   // 135
      { price: 90, quantity: 1, discount: 10 },     // 81
    ];
    const t = computeInvoiceTotals(items, 19);
    expect(t.subtotal).toBe(216);          // 135 + 81
    expect(t.discountTotal).toBe(9);       // 10% of 90
    expect(t.tvaAmount).toBe(41.04);       // 216 * 0.19
    expect(t.total).toBe(257.04);
  });

  test('zero TVA', () => {
    const t = computeInvoiceTotals([{ price: 10, quantity: 3, discount: 0 }], 0);
    expect(t.subtotal).toBe(30);
    expect(t.tvaAmount).toBe(0);
    expect(t.total).toBe(30);
  });

  test('empty invoice', () => {
    const t = computeInvoiceTotals([], 19);
    expect(t).toEqual({ subtotal: 0, discountTotal: 0, tvaAmount: 0, total: 0 });
  });
});
