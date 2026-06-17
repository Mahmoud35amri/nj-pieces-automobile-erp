const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');

const router = express.Router();

// Get activity log (all users - filtered by role)
router.get('/', auth, async (req, res) => {
  try {
    const { page = 1, limit = 30 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';

    // Admins see all activity, users see only their own
    const whereClause = isAdmin ? '' : 'WHERE al.user_id = ?';
    const whereParams = isAdmin ? [] : [req.user.id];

    const [rows] = await db.query(`
      SELECT al.*, u.name as user_name
      FROM activity_log al
      LEFT JOIN users u ON al.user_id = u.id
      ${whereClause}
      ORDER BY al.created_at DESC
      LIMIT ? OFFSET ?
    `, [...whereParams, Number(limit), offset]);

    const [countResult] = await db.query(
      `SELECT COUNT(*) as total FROM activity_log al ${whereClause}`, whereParams
    );

    res.json({
      success: true,
      data: rows,
      meta: { total: countResult[0].total, page: Number(page), limit: Number(limit) },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
