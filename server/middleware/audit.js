const { getDb } = require('../db');

function auditLog(req, res, next) {
  const originalJson = res.json.bind(res);
  res.json = function(body) {
    if (req.method !== 'GET' && res.statusCode < 400) {
      try {
        const db = getDb();
        const tableName = req.baseUrl.split('/').pop();
        db.prepare(`INSERT INTO audit_logs (user_id, action, table_name, record_id, new_value) VALUES (?, ?, ?, ?, ?)`).run(
          req.user?.id || 0, req.method + ' ' + req.path, tableName, req.params.id || null, JSON.stringify(req.body).substring(0, 500)
        );
      } catch(e) {}
    }
    return originalJson(body);
  };
  next();
}

module.exports = { auditLog };
