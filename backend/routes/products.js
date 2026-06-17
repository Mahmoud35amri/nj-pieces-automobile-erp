const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { validateProduct } = require('../middleware/validate');
const { logActivity } = require('../helpers/activityLog');
const upload = require('../middleware/upload');
const { computeSalePrice, isPriceBelowCost } = require('../helpers/pricing');
const { getEffectiveMarginRate } = require('../helpers/marginService');

const router = express.Router();

// Normalise an optional numeric body field to a Number or null.
const toNullableNumber = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
const isManual = (v) => v === true || v === 'true' || v === 1 || v === '1';

// Get all products with search, filter, pagination
router.get('/', auth, async (req, res) => {
  try {
    const { search, category_id, page = 1, limit = 20, low_stock } = req.query;
    let where = 'WHERE 1=1';
    const params = [];

    if (search) {
      where += ' AND (p.name LIKE ? OR p.description LIKE ? OR p.reference LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (category_id) {
      where += ' AND p.category_id = ?';
      params.push(category_id);
    }
    if (low_stock === 'true') {
      where += ' AND p.quantity <= p.stock_alert_threshold';
    }

    const [countResult] = await db.query(
      `SELECT COUNT(*) as total FROM products p LEFT JOIN categories c ON p.category_id = c.id ${where}`, params
    );
    const total = countResult[0].total;

    const offset = (Number(page) - 1) * Number(limit);
    const [rows] = await db.query(
      `SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id ${where} ORDER BY p.id DESC LIMIT ? OFFSET ?`,
      [...params, Number(limit), offset]
    );
    res.json({
      success: true,
      data: rows,
      meta: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / Number(limit)) },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// F1 — purchase price history of a product (optionally filtered by period)
router.get('/:id/price-history', auth, async (req, res) => {
  try {
    const { from, to } = req.query;
    let where = 'WHERE pph.product_id = ?';
    const params = [req.params.id];
    if (from) { where += ' AND pph.created_at >= ?'; params.push(from); }
    if (to) { where += ' AND pph.created_at <= ?'; params.push(to + ' 23:59:59'); }

    const [rows] = await db.query(
      `SELECT pph.*, u.name as user_name
       FROM product_price_history pph
       LEFT JOIN users u ON pph.user_id = u.id
       ${where}
       ORDER BY pph.created_at ASC`,
      params
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get one product (with compatibilities)
router.get('/:id', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?',
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Product not found' });
    const [compat] = await db.query(
      'SELECT * FROM part_vehicle_compat WHERE product_id = ? ORDER BY brand, model',
      [req.params.id]
    );
    res.json({ success: true, data: { ...rows[0], compatibilities: compat } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Create product (admin / stock_manager)
router.post('/', auth, requireRole('admin', 'superadmin', 'stock_manager'), validateProduct, async (req, res) => {
  try {
    const { name, description, price, quantity, category_id, stock_alert_threshold,
      reference, purchase_price, supplier_name, margin_specific, price_is_manual } = req.body;

    const pa = Number(purchase_price) || 0;
    const manual = isManual(price_is_manual);
    const marginSpec = toNullableNumber(margin_specific);

    let salePrice = Number(price) || 0;
    if (!manual) {
      const marginRate = await getEffectiveMarginRate({ categoryId: category_id || null, productMargin: marginSpec });
      salePrice = computeSalePrice(pa, marginRate);
    }
    const belowCost = manual && isPriceBelowCost(salePrice, pa);

    const [result] = await db.query(
      `INSERT INTO products
        (name, reference, description, price, purchase_price, supplier_name, margin_specific, price_is_manual, quantity, category_id, stock_alert_threshold)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, reference || null, description || '', salePrice, pa, supplier_name || null, marginSpec, manual ? 1 : 0,
        quantity, category_id || null, stock_alert_threshold || 10]
    );

    if (pa > 0) {
      await db.query(
        'INSERT INTO product_price_history (product_id, purchase_price, supplier_name, user_id) VALUES (?, ?, ?, ?)',
        [result.insertId, pa, supplier_name || null, req.user.id]
      );
    }

    await logActivity(req.user.id, 'CREATE', 'products', result.insertId, `Created product: ${name}`);
    res.status(201).json({ success: true, id: result.insertId, computed_price: salePrice, below_cost: belowCost });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Upload product image
router.post('/:id/image', auth, requireRole('admin', 'superadmin', 'stock_manager'), upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file' });
    const imagePath = `/uploads/${req.file.filename}`;
    await db.query('UPDATE products SET image = ? WHERE id = ?', [imagePath, req.params.id]);
    res.json({ success: true, image: imagePath });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Update product (admin / stock_manager) — records purchase-price history + recomputes sale price
router.put('/:id', auth, requireRole('admin', 'superadmin', 'stock_manager'), validateProduct, async (req, res) => {
  try {
    const { name, description, price, quantity, category_id, stock_alert_threshold,
      reference, purchase_price, supplier_name, margin_specific, price_is_manual } = req.body;

    const [existingRows] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (existingRows.length === 0) return res.status(404).json({ success: false, message: 'Product not found' });
    const existing = existingRows[0];

    const pa = (purchase_price === undefined || purchase_price === null || purchase_price === '')
      ? Number(existing.purchase_price) : Number(purchase_price);
    const manual = isManual(price_is_manual);
    const marginSpec = toNullableNumber(margin_specific);

    let salePrice = Number(price) || 0;
    if (!manual) {
      const marginRate = await getEffectiveMarginRate({ categoryId: category_id || null, productMargin: marginSpec });
      salePrice = computeSalePrice(pa, marginRate);
    }
    const belowCost = manual && isPriceBelowCost(salePrice, pa);

    await db.query(
      `UPDATE products SET name = ?, reference = ?, description = ?, price = ?, purchase_price = ?,
        supplier_name = ?, margin_specific = ?, price_is_manual = ?, quantity = ?, category_id = ?, stock_alert_threshold = ?
       WHERE id = ?`,
      [name, reference || null, description, salePrice, pa, supplier_name || null, marginSpec, manual ? 1 : 0,
        quantity, category_id || null, stock_alert_threshold || 10, req.params.id]
    );

    // Record purchase-price change (F1) + traceability
    if (Number(existing.purchase_price) !== pa) {
      await db.query(
        'INSERT INTO product_price_history (product_id, purchase_price, supplier_name, user_id) VALUES (?, ?, ?, ?)',
        [req.params.id, pa, supplier_name || existing.supplier_name || null, req.user.id]
      );
      await logActivity(req.user.id, 'PRICE_CHANGE', 'products', req.params.id,
        `Prix d'achat: ${existing.purchase_price} -> ${pa}`);
    }

    await logActivity(req.user.id, 'UPDATE', 'products', req.params.id, `Updated product: ${name}`);

    // Stock alert (existing behaviour preserved)
    if (Number(quantity) <= Number(stock_alert_threshold || 10)) {
      await db.query(
        `INSERT INTO notifications (type, title, message, user_id)
         SELECT 'stock_alert', ?, ?, u.id FROM users u JOIN roles r ON u.role_id = r.id WHERE r.name IN ('admin', 'superadmin')`,
        [`Stock faible: ${name}`, `Le produit "${name}" n'a plus que ${quantity} unites en stock.`]
      );
    }

    res.json({ success: true, message: 'Product updated', computed_price: salePrice, below_cost: belowCost });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Delete product (admin)
router.delete('/:id', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    await logActivity(req.user.id, 'DELETE', 'products', req.params.id, 'Product deleted');
    res.json({ success: true, message: 'Product deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get categories
router.get('/meta/categories', auth, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM categories ORDER BY name');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Create category
router.post('/meta/categories', auth, requireRole('admin', 'superadmin', 'stock_manager'), async (req, res) => {
  try {
    const { name } = req.body;
    const [result] = await db.query('INSERT INTO categories (name) VALUES (?)', [name]);
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
