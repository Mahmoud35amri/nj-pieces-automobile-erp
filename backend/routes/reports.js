const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { logActivity } = require('../helpers/activityLog');
const { buildMonthlySummary } = require('../helpers/reporting');

const router = express.Router();

const adminOnly = requireRole('admin', 'superadmin');

// Revenue report by date range
router.get('/revenue', auth, adminOnly, async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    let query = `
      SELECT
        DATE_FORMAT(created_at, '%Y-%m-%d') as date,
        COUNT(*) as invoice_count,
        SUM(total) as revenue,
        SUM(CASE WHEN status = 'paid' THEN total ELSE 0 END) as paid_revenue,
        SUM(CASE WHEN status = 'pending' THEN total ELSE 0 END) as pending_revenue
      FROM invoices WHERE 1=1
    `;
    const params = [];

    if (start_date) { query += ' AND created_at >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND created_at <= ?'; params.push(end_date + ' 23:59:59'); }

    query += ' GROUP BY DATE_FORMAT(created_at, \'%Y-%m-%d\') ORDER BY date DESC';

    const [rows] = await db.query(query, params);

    const totals = rows.reduce((acc, row) => ({
      totalRevenue: acc.totalRevenue + Number(row.revenue),
      totalPaid: acc.totalPaid + Number(row.paid_revenue),
      totalPending: acc.totalPending + Number(row.pending_revenue),
      totalInvoices: acc.totalInvoices + row.invoice_count,
    }), { totalRevenue: 0, totalPaid: 0, totalPending: 0, totalInvoices: 0 });

    res.json({ success: true, data: rows, totals });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Top selling products report
router.get('/top-products', auth, adminOnly, async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    const [rows] = await db.query(`
      SELECT p.id, p.name, p.price, p.quantity as current_stock,
             SUM(ii.quantity) as total_sold,
             SUM(ii.quantity * ii.price) as total_revenue
      FROM invoice_items ii
      JOIN products p ON ii.product_id = p.id
      GROUP BY p.id, p.name, p.price, p.quantity
      ORDER BY total_sold DESC
      LIMIT ?
    `, [Number(limit)]);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Top clients report
router.get('/top-clients', auth, adminOnly, async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    const [rows] = await db.query(`
      SELECT c.id, c.name, c.email, c.client_type,
             COUNT(i.id) as invoice_count,
             SUM(i.total) as total_spent
      FROM clients c
      JOIN invoices i ON c.id = i.client_id
      GROUP BY c.id, c.name, c.email, c.client_type
      ORDER BY total_spent DESC
      LIMIT ?
    `, [Number(limit)]);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Stock report
router.get('/stock', auth, adminOnly, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT p.id, p.name, p.quantity, p.stock_alert_threshold, p.price, p.purchase_price,
             c.name as category,
             (p.quantity * p.price) as stock_value,
             CASE WHEN p.quantity <= p.stock_alert_threshold THEN 'low' ELSE 'ok' END as status
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ORDER BY p.quantity ASC
    `);

    const totalValue = rows.reduce((sum, r) => sum + Number(r.stock_value), 0);
    const lowStockCount = rows.filter(r => r.status === 'low').length;

    res.json({ success: true, data: rows, summary: { totalValue, totalProducts: rows.length, lowStockCount } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// --- F6 : Rapport mensuel consolide ------------------------------------------

// Aggregate sales + COGS for a given month/year
const aggregateMonth = async (month, year) => {
  const [salesRows] = await db.query(
    `SELECT COALESCE(SUM(total), 0) as sales, COUNT(*) as invoice_count
     FROM invoices
     WHERE YEAR(created_at) = ? AND MONTH(created_at) = ? AND status <> 'cancelled'`,
    [year, month]
  );
  const [cogsRows] = await db.query(
    `SELECT COALESCE(SUM(ii.quantity * p.purchase_price), 0) as cogs
     FROM invoice_items ii
     JOIN invoices i ON ii.invoice_id = i.id
     JOIN products p ON ii.product_id = p.id
     WHERE YEAR(i.created_at) = ? AND MONTH(i.created_at) = ? AND i.status <> 'cancelled'`,
    [year, month]
  );
  return {
    sales: Number(salesRows[0].sales),
    invoiceCount: Number(salesRows[0].invoice_count),
    cogs: Number(cogsRows[0].cogs),
  };
};

// Consolidated monthly report (sales, purchases=COGS, gross margin, vs previous month)
router.get('/monthly', auth, adminOnly, async (req, res) => {
  try {
    const now = new Date();
    const month = Number(req.query.month) || (now.getMonth() + 1);
    const year = Number(req.query.year) || now.getFullYear();

    const cur = await aggregateMonth(month, year);
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const prev = await aggregateMonth(prevMonth, prevYear);

    const summary = buildMonthlySummary({
      totalSales: cur.sales,
      totalPurchases: cur.cogs,
      prevSales: prev.sales,
      prevPurchases: prev.cogs,
    });

    const [byProduct] = await db.query(
      `SELECT p.reference, p.name, p.supplier_name,
              SUM(ii.quantity) as qty,
              SUM(ii.quantity * ii.price) as revenue,
              SUM(ii.quantity * p.purchase_price) as cost
       FROM invoice_items ii
       JOIN invoices i ON ii.invoice_id = i.id
       JOIN products p ON ii.product_id = p.id
       WHERE YEAR(i.created_at) = ? AND MONTH(i.created_at) = ? AND i.status <> 'cancelled'
       GROUP BY p.id, p.reference, p.name, p.supplier_name
       ORDER BY revenue DESC`,
      [year, month]
    );

    const [invoices] = await db.query(
      `SELECT i.invoice_number, i.total, i.status, i.created_at, c.name as client_name
       FROM invoices i LEFT JOIN clients c ON i.client_id = c.id
       WHERE YEAR(i.created_at) = ? AND MONTH(i.created_at) = ? AND i.status <> 'cancelled'
       ORDER BY i.created_at`,
      [year, month]
    );

    res.json({
      success: true,
      data: { month, year, summary, invoiceCount: cur.invoiceCount, byProduct, invoices },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Saved monthly report snapshots
router.get('/monthly/saved', auth, adminOnly, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT mr.*, u.name as user_name
       FROM monthly_report mr LEFT JOIN users u ON mr.user_id = u.id
       ORDER BY mr.year DESC, mr.month DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Generate & persist a monthly snapshot
router.post('/monthly/save', auth, adminOnly, async (req, res) => {
  try {
    const now = new Date();
    const month = Number(req.body.month) || (now.getMonth() + 1);
    const year = Number(req.body.year) || now.getFullYear();

    const cur = await aggregateMonth(month, year);
    const grossMargin = cur.sales - cur.cogs;

    await db.query(
      `INSERT INTO monthly_report (month, year, total_sales, total_purchases, gross_margin, user_id)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE total_sales = VALUES(total_sales), total_purchases = VALUES(total_purchases),
         gross_margin = VALUES(gross_margin), generated_at = CURRENT_TIMESTAMP, user_id = VALUES(user_id)`,
      [month, year, cur.sales, cur.cogs, grossMargin, req.user.id]
    );
    await logActivity(req.user.id, 'GENERATE_REPORT', 'monthly_report', null, `Rapport ${month}/${year} genere`);
    res.json({ success: true, message: 'Rapport enregistre', data: { month, year, total_sales: cur.sales, total_purchases: cur.cogs, gross_margin: grossMargin } });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
