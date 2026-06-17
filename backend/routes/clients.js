const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { validateClient } = require('../middleware/validate');
const { logActivity } = require('../helpers/activityLog');

const router = express.Router();

const VALID_TYPES = ['Standard', 'Fidele', 'VIP'];
const normalizeType = (t) => (VALID_TYPES.includes(t) ? t : 'Standard');

// Get all clients with search, type filter and pagination
router.get('/', auth, async (req, res) => {
  try {
    const { search, type, page = 1, limit = 20 } = req.query;
    let where = 'WHERE 1=1';
    const params = [];

    if (search) {
      where += ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (type) { where += ' AND client_type = ?'; params.push(type); }

    const [countResult] = await db.query(`SELECT COUNT(*) as total FROM clients ${where}`, params);
    const total = countResult[0].total;

    const offset = (Number(page) - 1) * Number(limit);
    const [rows] = await db.query(
      `SELECT * FROM clients ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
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

// F3 — clients whose birthday falls this month (relances / anniversaires)
router.get('/birthdays', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, name, phone, email, client_type, birthday
       FROM clients
       WHERE birthday IS NOT NULL AND MONTH(birthday) = MONTH(CURDATE())
       ORDER BY DAY(birthday)`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get one client with purchase history + loyalty stats (F3)
router.get('/:id', auth, async (req, res) => {
  try {
    const [client] = await db.query('SELECT * FROM clients WHERE id = ?', [req.params.id]);
    if (client.length === 0) return res.status(404).json({ success: false, message: 'Client not found' });

    const [invoices] = await db.query(
      `SELECT id, invoice_number, total, status, created_at
       FROM invoices WHERE client_id = ? ORDER BY created_at DESC`,
      [req.params.id]
    );

    const [statsRows] = await db.query(
      `SELECT COUNT(*) as invoice_count,
              COALESCE(SUM(total), 0) as total_ca,
              COALESCE(AVG(total), 0) as avg_basket,
              MIN(created_at) as first_purchase,
              MAX(created_at) as last_purchase
       FROM invoices WHERE client_id = ? AND status <> 'cancelled'`,
      [req.params.id]
    );

    const stats = statsRows[0];
    res.json({
      success: true,
      data: {
        ...client[0],
        invoices,
        stats: {
          invoiceCount: Number(stats.invoice_count),
          totalCA: Number(stats.total_ca),
          avgBasket: Number(stats.avg_basket),
          firstPurchase: stats.first_purchase,
          lastPurchase: stats.last_purchase,
        },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Create client (with loyalty fields)
router.post('/', auth, requireRole('user', 'admin', 'superadmin'), validateClient, async (req, res) => {
  try {
    const { name, email, phone, address, notes, client_type, discount_rate, cin_mf, join_date, birthday } = req.body;
    const [result] = await db.query(
      `INSERT INTO clients (name, email, phone, address, notes, client_type, discount_rate, cin_mf, join_date, birthday)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, email || null, phone || '', address || '', notes || '',
        normalizeType(client_type), Number(discount_rate) || 0, cin_mf || null, join_date || null, birthday || null]
    );
    await logActivity(req.user.id, 'CREATE', 'clients', result.insertId, `Created client: ${name}`);
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Update client (with loyalty fields)
router.put('/:id', auth, requireRole('admin', 'superadmin'), validateClient, async (req, res) => {
  try {
    const { name, email, phone, address, notes, client_type, discount_rate, cin_mf, join_date, birthday } = req.body;
    await db.query(
      `UPDATE clients SET name = ?, email = ?, phone = ?, address = ?, notes = ?,
        client_type = ?, discount_rate = ?, cin_mf = ?, join_date = ?, birthday = ? WHERE id = ?`,
      [name, email, phone, address, notes,
        normalizeType(client_type), Number(discount_rate) || 0, cin_mf || null, join_date || null, birthday || null,
        req.params.id]
    );
    await logActivity(req.user.id, 'UPDATE', 'clients', req.params.id, `Updated client: ${name}`);
    res.json({ success: true, message: 'Client updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Delete client
router.delete('/:id', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    await db.query('DELETE FROM clients WHERE id = ?', [req.params.id]);
    await logActivity(req.user.id, 'DELETE', 'clients', req.params.id, 'Client deleted');
    res.json({ success: true, message: 'Client deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
