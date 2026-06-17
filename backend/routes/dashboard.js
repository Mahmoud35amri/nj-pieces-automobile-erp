const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();

// Dashboard with chart data and alerts
router.get('/', auth, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';
    const [products] = await db.query('SELECT COUNT(*) as count FROM products');
    const [clients] = await db.query('SELECT COUNT(*) as count FROM clients');
    const [invoices] = await db.query('SELECT COUNT(*) as count FROM invoices');
    const [revenue] = await db.query("SELECT COALESCE(SUM(total), 0) as total FROM invoices WHERE status = 'paid'");
    const [pendingInvoices] = await db.query("SELECT COUNT(*) as count FROM invoices WHERE status = 'pending'");
    const [lowStockProducts] = await db.query('SELECT COUNT(*) as count FROM products WHERE quantity <= stock_alert_threshold');

    // Monthly revenue for chart (last 12 months)
    const [monthlyRevenue] = await db.query(`
      SELECT
        DATE_FORMAT(created_at, '%Y-%m') as month,
        SUM(total) as revenue,
        COUNT(*) as invoice_count
      FROM invoices
      WHERE status = 'paid' AND created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
      GROUP BY DATE_FORMAT(created_at, '%Y-%m')
      ORDER BY month ASC
    `);

    // Top 5 products by quantity sold
    const [topProducts] = await db.query(`
      SELECT p.name, SUM(ii.quantity) as total_sold
      FROM invoice_items ii
      JOIN products p ON ii.product_id = p.id
      GROUP BY p.id, p.name
      ORDER BY total_sold DESC
      LIMIT 5
    `);

    // Recent activity (admins see all, users see own)
    const activityQuery = isAdmin
      ? `SELECT al.*, u.name as user_name FROM activity_log al LEFT JOIN users u ON al.user_id = u.id ORDER BY al.created_at DESC LIMIT 10`
      : `SELECT al.*, u.name as user_name FROM activity_log al LEFT JOIN users u ON al.user_id = u.id WHERE al.user_id = ? ORDER BY al.created_at DESC LIMIT 10`;
    const activityParams = isAdmin ? [] : [req.user.id];
    const [recentActivity] = await db.query(activityQuery, activityParams);

    // Low stock products list
    const [lowStockList] = await db.query(`
      SELECT id, name, quantity, stock_alert_threshold
      FROM products
      WHERE quantity <= stock_alert_threshold
      ORDER BY quantity ASC
      LIMIT 10
    `);

    // Gross margin of the current month (ventes - COGS) — F6 widget
    const [marginMonth] = await db.query(`
      SELECT
        COALESCE((SELECT SUM(total) FROM invoices
          WHERE YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE()) AND status <> 'cancelled'), 0) as sales,
        COALESCE((SELECT SUM(ii.quantity * p.purchase_price)
          FROM invoice_items ii JOIN invoices i ON ii.invoice_id = i.id JOIN products p ON ii.product_id = p.id
          WHERE YEAR(i.created_at) = YEAR(CURDATE()) AND MONTH(i.created_at) = MONTH(CURDATE()) AND i.status <> 'cancelled'), 0) as cogs
    `);

    // Top loyal clients (Fidele / VIP) by cumulative turnover — F3 widget
    const [topLoyalClients] = await db.query(`
      SELECT c.id, c.name, c.client_type,
             COALESCE(SUM(i.total), 0) as total_ca
      FROM clients c
      LEFT JOIN invoices i ON c.id = i.client_id AND i.status <> 'cancelled'
      WHERE c.client_type IN ('Fidele', 'VIP')
      GROUP BY c.id, c.name, c.client_type
      ORDER BY total_ca DESC
      LIMIT 5
    `);

    const monthSales = Number(marginMonth[0].sales);
    const monthCogs = Number(marginMonth[0].cogs);

    res.json({
      success: true,
      data: {
        stats: {
          totalProducts: products[0].count,
          totalClients: clients[0].count,
          totalInvoices: invoices[0].count,
          totalRevenue: revenue[0].total,
          pendingInvoices: pendingInvoices[0].count,
          lowStockProducts: lowStockProducts[0].count,
          monthSales,
          monthCogs,
          monthMargin: monthSales - monthCogs,
        },
        charts: {
          monthlyRevenue,
          topProducts,
        },
        topLoyalClients,
        recentActivity,
        lowStockList,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
