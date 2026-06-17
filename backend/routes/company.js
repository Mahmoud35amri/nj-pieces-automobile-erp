// F2 (support) — Parametres de la societe pour la facture personnalisee (singleton id=1).
const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { logActivity } = require('../helpers/activityLog');
const upload = require('../middleware/upload');

const router = express.Router();

const DEFAULTS = {
  id: 1,
  name: 'NJ Pieces Automobile',
  address: '',
  phone: '',
  email: '',
  tax_id: '',
  logo: null,
  footer_conditions: '',
  default_payment_method: 'Especes',
};

// Get company settings (creates the default row if missing)
router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM company_settings WHERE id = 1');
    if (rows.length === 0) {
      await db.query(
        `INSERT INTO company_settings (id, name, address, phone, email, tax_id, footer_conditions, default_payment_method)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
        [DEFAULTS.name, DEFAULTS.address, DEFAULTS.phone, DEFAULTS.email, DEFAULTS.tax_id, DEFAULTS.footer_conditions, DEFAULTS.default_payment_method]
      );
      return res.json({ success: true, data: { ...DEFAULTS } });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Update company settings
router.put('/', auth, requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const { name, address, phone, email, tax_id, footer_conditions, default_payment_method } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Nom de la societe requis' });
    }
    await db.query(
      `INSERT INTO company_settings (id, name, address, phone, email, tax_id, footer_conditions, default_payment_method)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
         email = VALUES(email), tax_id = VALUES(tax_id), footer_conditions = VALUES(footer_conditions),
         default_payment_method = VALUES(default_payment_method)`,
      [name, address || '', phone || '', email || '', tax_id || '', footer_conditions || '', default_payment_method || '']
    );
    await logActivity(req.user.id, 'UPDATE', 'company_settings', 1, 'Parametres societe mis a jour');
    res.json({ success: true, message: 'Parametres enregistres' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Upload the company logo
router.post('/logo', auth, requireRole('admin', 'superadmin'), upload.single('logo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file' });
    const logoPath = `/uploads/${req.file.filename}`;
    await db.query(
      `INSERT INTO company_settings (id, name, logo) VALUES (1, ?, ?)
       ON DUPLICATE KEY UPDATE logo = VALUES(logo)`,
      [DEFAULTS.name, logoPath]
    );
    res.json({ success: true, logo: logoPath });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
