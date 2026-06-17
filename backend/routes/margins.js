// F5 — Configuration des marges (marge globale + marges par categorie) + recalcul des prix.
const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { logActivity } = require('../helpers/activityLog');
const { computeSalePrice } = require('../helpers/pricing');
const { getGlobalMargin, getEffectiveMarginRate } = require('../helpers/marginService');

const router = express.Router();

// Current margin configuration: global rate + per-category overrides
router.get('/', auth, async (req, res) => {
  try {
    const globalMargin = await getGlobalMargin();
    const [categories] = await db.query(
      `SELECT c.id as category_id, c.name as category_name,
        (SELECT mc.margin_rate FROM margin_config mc
          WHERE mc.scope = 'category' AND mc.category_id = c.id
          ORDER BY mc.id DESC LIMIT 1) as margin_rate
       FROM categories c ORDER BY c.name`
    );
    res.json({ success: true, data: { global: globalMargin, categories } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Margin change history
router.get('/history', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT mc.*, c.name as category_name, u.name as user_name
       FROM margin_config mc
       LEFT JOIN categories c ON mc.category_id = c.id
       LEFT JOIN users u ON mc.user_id = u.id
       ORDER BY mc.id DESC LIMIT 50`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Set the global margin
router.put('/global', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const rate = Number(req.body.margin_rate);
    if (Number.isNaN(rate) || rate < 0) {
      return res.status(400).json({ success: false, message: 'Taux de marge invalide' });
    }
    await db.query(
      "INSERT INTO margin_config (scope, category_id, margin_rate, user_id) VALUES ('global', NULL, ?, ?)",
      [rate, req.user.id]
    );
    await logActivity(req.user.id, 'MARGIN_GLOBAL', 'margin_config', null, `Marge globale: ${rate}%`);
    res.json({ success: true, message: 'Marge globale mise a jour' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Set a category margin
router.post('/category', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const { category_id } = req.body;
    const rate = Number(req.body.margin_rate);
    if (!category_id || Number.isNaN(rate) || rate < 0) {
      return res.status(400).json({ success: false, message: 'Donnees invalides' });
    }
    await db.query(
      "INSERT INTO margin_config (scope, category_id, margin_rate, user_id) VALUES ('category', ?, ?, ?)",
      [category_id, rate, req.user.id]
    );
    await logActivity(req.user.id, 'MARGIN_CATEGORY', 'margin_config', category_id, `Marge categorie ${category_id}: ${rate}%`);
    res.json({ success: true, message: 'Marge categorie mise a jour' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Remove a category override (falls back to global)
router.delete('/category/:categoryId', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    await db.query("DELETE FROM margin_config WHERE scope = 'category' AND category_id = ?", [req.params.categoryId]);
    await logActivity(req.user.id, 'MARGIN_CATEGORY_DELETE', 'margin_config', req.params.categoryId, 'Marge categorie supprimee');
    res.json({ success: true, message: 'Marge categorie supprimee' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Recalculate sale prices for all non-manual products from their effective margin
router.post('/recalculate', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const [products] = await db.query(
      'SELECT id, purchase_price, category_id, margin_specific FROM products WHERE price_is_manual = 0'
    );
    let updated = 0;
    for (const p of products) {
      const marginRate = await getEffectiveMarginRate({
        categoryId: p.category_id,
        productMargin: p.margin_specific,
      });
      const newPrice = computeSalePrice(p.purchase_price, marginRate);
      await db.query('UPDATE products SET price = ? WHERE id = ?', [newPrice, p.id]);
      updated += 1;
    }
    await logActivity(req.user.id, 'MARGIN_RECALC', 'products', null, `Recalcul de ${updated} prix de vente`);
    res.json({ success: true, message: `Prix recalcules pour ${updated} produit(s)`, updated });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
