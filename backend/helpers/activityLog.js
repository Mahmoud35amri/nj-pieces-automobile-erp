const db = require('../config/db');

const logActivity = async (userId, action, entity, entityId, details = '') => {
  try {
    await db.query(
      'INSERT INTO activity_log (user_id, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?)',
      [userId, action, entity, entityId, details]
    );
  } catch (err) {
    // Don't let logging errors break the main flow
  }
};

module.exports = { logActivity };
