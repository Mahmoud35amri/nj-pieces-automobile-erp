const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { logActivity } = require('../helpers/activityLog');
const upload = require('../middleware/upload');

const router = express.Router();

// Get all users (admin only)
router.get('/', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.email, r.name as role, u.is_locked, u.last_login, u.created_at
       FROM users u JOIN roles r ON u.role_id = r.id
       ORDER BY u.id DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get current user profile
router.get('/profile', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.email, r.name as role, u.avatar, u.last_login, u.created_at
       FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ?`,
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Update profile
router.put('/profile', auth, async (req, res) => {
  try {
    const { name, email } = req.body;
    await db.query('UPDATE users SET name = ?, email = ? WHERE id = ?', [name, email, req.user.id]);
    await logActivity(req.user.id, 'UPDATE_PROFILE', 'users', req.user.id, 'Profile updated');
    res.json({ success: true, message: 'Profile updated' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Upload avatar
router.post('/avatar', auth, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const avatarPath = `/uploads/${req.file.filename}`;
    await db.query('UPDATE users SET avatar = ? WHERE id = ?', [avatarPath, req.user.id]);
    res.json({ success: true, avatar: avatarPath });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Create user (admin only)
router.post('/', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const { name, email, password, role_id } = req.body;
    const hashedPassword = await bcrypt.hash(password, 12);
    const [result] = await db.query(
      'INSERT INTO users (name, email, password, role_id) VALUES (?, ?, ?, ?)',
      [name, email, hashedPassword, role_id || 3]
    );
    await logActivity(req.user.id, 'CREATE', 'users', result.insertId, `Created user: ${name}`);
    res.status(201).json({ success: true, id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Update user role (admin only)
router.put('/:id', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const { name, email, role_id, is_locked } = req.body;
    await db.query(
      'UPDATE users SET name = ?, email = ?, role_id = ?, is_locked = ?, login_attempts = 0 WHERE id = ?',
      [name, email, role_id, is_locked ? 1 : 0, req.params.id]
    );
    await logActivity(req.user.id, 'UPDATE', 'users', req.params.id, `Updated user: ${name}`);
    res.json({ success: true, message: 'User updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Delete user (superadmin only)
router.delete('/:id', auth, requireRole('superadmin'), async (req, res) => {
  try {
    if (Number(req.params.id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'Cannot delete yourself' });
    }
    await db.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    await logActivity(req.user.id, 'DELETE', 'users', req.params.id, 'User deleted');
    res.json({ success: true, message: 'User deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get roles
router.get('/roles', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM roles');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
