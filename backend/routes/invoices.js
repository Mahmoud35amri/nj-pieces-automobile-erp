const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { validateInvoice } = require('../middleware/validate');
const { logActivity } = require('../helpers/activityLog');
const { computeInvoiceTotals } = require('../helpers/invoiceTotals');

const router = express.Router();

// Generate invoice number
const generateInvoiceNumber = async () => {
  const [rows] = await db.query('SELECT COUNT(*) as count FROM invoices');
  const num = rows[0].count + 1;
  return `FAC-${String(num).padStart(4, '0')}`;
};

// Get all invoices with filters
router.get('/', auth, async (req, res) => {
  try {
    const { status, client_id, page = 1, limit = 20 } = req.query;
    let where = 'WHERE 1=1';
    const params = [];

    if (status) { where += ' AND i.status = ?'; params.push(status); }
    if (client_id) { where += ' AND i.client_id = ?'; params.push(client_id); }

    const [countResult] = await db.query(
      `SELECT COUNT(*) as total FROM invoices i ${where}`, params
    );
    const total = countResult[0].total;

    const offset = (Number(page) - 1) * Number(limit);
    const [rows] = await db.query(
      `SELECT i.*, c.name as client_name, u.name as created_by_name
       FROM invoices i
       LEFT JOIN clients c ON i.client_id = c.id
       LEFT JOIN users u ON i.created_by = u.id
       ${where}
       ORDER BY i.id DESC LIMIT ? OFFSET ?`,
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

// Get one invoice with items, client details and company settings (for the PDF)
router.get('/:id', auth, async (req, res) => {
  try {
    const [invoice] = await db.query(
      `SELECT i.*, c.name as client_name, c.email as client_email, c.phone as client_phone,
              c.address as client_address, c.cin_mf as client_cin_mf, c.client_type as client_type,
              c.discount_rate as client_discount_rate
       FROM invoices i LEFT JOIN clients c ON i.client_id = c.id WHERE i.id = ?`,
      [req.params.id]
    );
    if (invoice.length === 0) return res.status(404).json({ success: false, message: 'Invoice not found' });

    const [items] = await db.query(
      `SELECT ii.*, p.name as product_name, p.reference as product_reference,
        (SELECT GROUP_CONCAT(DISTINCT CONCAT(pvc.brand, ' ', pvc.model) SEPARATOR ', ')
           FROM part_vehicle_compat pvc WHERE pvc.product_id = ii.product_id) as compatibility
       FROM invoice_items ii
       LEFT JOIN products p ON ii.product_id = p.id WHERE ii.invoice_id = ?`,
      [req.params.id]
    );

    const [companyRows] = await db.query('SELECT * FROM company_settings WHERE id = 1');
    const company = companyRows[0] || null;

    res.json({ success: true, data: { ...invoice[0], items, company } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Create invoice with totals (TVA, remises), auto-stock deduction
router.post('/', auth, requireRole('user', 'admin', 'superadmin'), validateInvoice, async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { client_id, items, tva_rate = 19, notes, conditions, payment_method } = req.body;
    const invoiceNumber = await generateInvoiceNumber();

    const totals = computeInvoiceTotals(items, tva_rate);

    const [result] = await connection.query(
      `INSERT INTO invoices
        (invoice_number, client_id, total, subtotal, discount_total, tva_rate, tva_amount, status, notes, conditions, payment_method, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [invoiceNumber, client_id, totals.total, totals.subtotal, totals.discountTotal, tva_rate, totals.tvaAmount,
        'pending', notes || null, conditions || null, payment_method || null, req.user.id]
    );

    for (const item of items) {
      await connection.query(
        'INSERT INTO invoice_items (invoice_id, product_id, quantity, price, discount) VALUES (?, ?, ?, ?, ?)',
        [result.insertId, item.product_id, item.quantity, item.price, Number(item.discount) || 0]
      );
      // Auto-deduct stock
      await connection.query(
        'UPDATE products SET quantity = GREATEST(quantity - ?, 0) WHERE id = ?',
        [item.quantity, item.product_id]
      );

      // Check stock alert after deduction
      const [product] = await connection.query(
        'SELECT name, quantity, stock_alert_threshold FROM products WHERE id = ?',
        [item.product_id]
      );
      if (product.length > 0 && product[0].quantity <= product[0].stock_alert_threshold) {
        await connection.query(
          `INSERT INTO notifications (type, title, message, user_id)
           SELECT 'stock_alert', ?, ?, u.id FROM users u JOIN roles r ON u.role_id = r.id WHERE r.name IN ('admin', 'superadmin')`,
          [`Stock faible: ${product[0].name}`, `Le produit "${product[0].name}" n'a plus que ${product[0].quantity} unites.`]
        );
      }
    }

    await connection.commit();
    await logActivity(req.user.id, 'CREATE', 'invoices', result.insertId, `Created invoice: ${invoiceNumber}`);
    res.status(201).json({ success: true, id: result.insertId, invoice_number: invoiceNumber, totals });
  } catch (err) {
    await connection.rollback();
    res.status(500).json({ success: false, message: 'Server error' });
  } finally {
    connection.release();
  }
});

// Update invoice status
router.put('/:id/status', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const { status } = req.body;
    if (!['pending', 'paid', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }
    await db.query('UPDATE invoices SET status = ? WHERE id = ?', [status, req.params.id]);
    await logActivity(req.user.id, 'UPDATE_STATUS', 'invoices', req.params.id, `Status changed to: ${status}`);

    if (status === 'pending') {
      const [inv] = await db.query('SELECT invoice_number, total FROM invoices WHERE id = ?', [req.params.id]);
      if (inv.length > 0) {
        await db.query(
          `INSERT INTO notifications (type, title, message, user_id)
           SELECT 'invoice_unpaid', ?, ?, u.id FROM users u JOIN roles r ON u.role_id = r.id WHERE r.name IN ('admin', 'superadmin')`,
          [`Facture impayee: ${inv[0].invoice_number}`, `La facture ${inv[0].invoice_number} (${inv[0].total} DT) est en attente de paiement.`]
        );
      }
    }

    res.json({ success: true, message: 'Status updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Delete invoice (superadmin only)
router.delete('/:id', auth, requireRole('superadmin'), async (req, res) => {
  try {
    await db.query('DELETE FROM invoices WHERE id = ?', [req.params.id]);
    await logActivity(req.user.id, 'DELETE', 'invoices', req.params.id, 'Invoice deleted');
    res.json({ success: true, message: 'Invoice deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
