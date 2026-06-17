// DB-backed margin resolution (F5). Combines the margin_config table with the
// pure pricing logic. Used by products.js and margins.js.
const db = require('../config/db');
const { resolveEffectiveMargin } = require('./pricing');

/** Latest global margin rate (%), or 0 if none configured. */
const getGlobalMargin = async () => {
  const [rows] = await db.query(
    "SELECT margin_rate FROM margin_config WHERE scope = 'global' ORDER BY id DESC LIMIT 1"
  );
  return rows.length ? Number(rows[0].margin_rate) : 0;
};

/** Latest category-specific margin rate (%), or null if none. */
const getCategoryMargin = async (categoryId) => {
  if (!categoryId) return null;
  const [rows] = await db.query(
    "SELECT margin_rate FROM margin_config WHERE scope = 'category' AND category_id = ? ORDER BY id DESC LIMIT 1",
    [categoryId]
  );
  return rows.length ? Number(rows[0].margin_rate) : null;
};

/**
 * Effective margin for a product: product-specific > category > global.
 * @param {{ categoryId?: number|null, productMargin?: number|null }} opts
 * @returns {Promise<number>}
 */
const getEffectiveMarginRate = async ({ categoryId, productMargin } = {}) => {
  const [globalMargin, categoryMargin] = await Promise.all([
    getGlobalMargin(),
    getCategoryMargin(categoryId),
  ]);
  return resolveEffectiveMargin({ productMargin, categoryMargin, globalMargin });
};

module.exports = { getGlobalMargin, getCategoryMargin, getEffectiveMarginRate };
