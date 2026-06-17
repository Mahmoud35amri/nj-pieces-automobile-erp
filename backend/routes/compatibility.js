// F4 — Compatibilite des pieces avec les vehicules.
const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { logActivity } = require('../helpers/activityLog');

const router = express.Router();

const canEdit = requireRole('admin', 'superadmin', 'stock_manager');

// List compatibilities of a product
router.get('/product/:productId', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM part_vehicle_compat WHERE product_id = ? ORDER BY brand, model',
      [req.params.productId]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Search products by vehicle (brand / model / year)
router.get('/search', auth, async (req, res) => {
  try {
    const { brand, model, year } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (brand) { where += ' AND pvc.brand LIKE ?'; params.push(`%${brand}%`); }
    if (model) { where += ' AND pvc.model LIKE ?'; params.push(`%${model}%`); }
    if (year) {
      where += ' AND (pvc.year_start IS NULL OR pvc.year_start <= ?) AND (pvc.year_end IS NULL OR pvc.year_end >= ?)';
      params.push(Number(year), Number(year));
    }
    const [rows] = await db.query(
      `SELECT pvc.id as compat_id, pvc.brand, pvc.model, pvc.year_start, pvc.year_end, pvc.engine,
              p.id, p.name, p.reference, p.price, p.quantity, c.name as category_name
       FROM part_vehicle_compat pvc
       JOIN products p ON pvc.product_id = p.id
       LEFT JOIN categories c ON p.category_id = c.id
       ${where}
       ORDER BY p.name`,
      params
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Add a compatibility to a product
router.post('/product/:productId', auth, canEdit, async (req, res) => {
  try {
    const { brand, model, year_start, year_end, engine } = req.body;
    if (!brand || !model) {
      return res.status(400).json({ success: false, message: 'Marque et modele requis' });
    }
    const [result] = await db.query(
      'INSERT INTO part_vehicle_compat (product_id, brand, model, year_start, year_end, engine) VALUES (?, ?, ?, ?, ?, ?)',
      [req.params.productId, brand, model, year_start || null, year_end || null, engine || null]
    );
    await logActivity(req.user.id, 'CREATE', 'part_vehicle_compat', result.insertId, `Compat: ${brand} ${model}`);
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Bulk import compatibilities (from a parsed CSV)
router.post('/product/:productId/import', auth, canEdit, async (req, res) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    if (rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucune ligne a importer' });
    }
    let inserted = 0;
    for (const r of rows) {
      if (!r.brand || !r.model) continue;
      await db.query(
        'INSERT INTO part_vehicle_compat (product_id, brand, model, year_start, year_end, engine) VALUES (?, ?, ?, ?, ?, ?)',
        [req.params.productId, r.brand, r.model, r.year_start || null, r.year_end || null, r.engine || null]
      );
      inserted += 1;
    }
    await logActivity(req.user.id, 'IMPORT', 'part_vehicle_compat', req.params.productId, `Import ${inserted} compatibilites`);
    res.json({ success: true, message: `${inserted} compatibilite(s) importee(s)`, inserted });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Delete a compatibility
router.delete('/:id', auth, canEdit, async (req, res) => {
  try {
    await db.query('DELETE FROM part_vehicle_compat WHERE id = ?', [req.params.id]);
    await logActivity(req.user.id, 'DELETE', 'part_vehicle_compat', req.params.id, 'Compatibilite supprimee');
    res.json({ success: true, message: 'Compatibilite supprimee' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
