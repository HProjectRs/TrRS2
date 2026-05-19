const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { initDb, getDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/pos', require('./routes/pos'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/hr', require('./routes/hr'));
app.use('/api/accounting', require('./routes/accounting'));
app.use('/api/recipes', require('./routes/recipes'));
app.use('/api/tables', require('./routes/tables'));
app.use('/api/suppliers', require('./routes/suppliers'));
app.use('/api/crm', require('./routes/crm'));
app.use('/api/delivery', require('./routes/delivery'));
app.use('/api/reports', require('./routes/reports'));

app.get('/api/settings', (req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM settings').all();
    const settings = {};
    for (const r of rows) settings[r.key] = r.value;
    res.json({ success: true, data: settings });
  } catch(err) { res.status(500).json({ success: false, error: err.message }); }
});

app.post('/api/settings', (req, res) => {
  try {
    const db = getDb();
    for (const [key, value] of Object.entries(req.body)) {
      const existing = db.prepare('SELECT id FROM settings WHERE key = ?').get(key);
      if (existing) db.prepare('UPDATE settings SET value = ? WHERE key = ?').run(String(value), key);
      else db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(key, String(value));
    }
    res.json({ success: true, data: { message: 'Settings saved' } });
  } catch(err) { res.status(500).json({ success: false, error: err.message }); }
});

app.post('/api/backup', (req, res) => {
  try {
    const backupsDir = path.join(__dirname, '..', 'backups');
    if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir);
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const filename = `restaurant_backup_${date}_${Date.now()}.db`;
    const dest = path.join(backupsDir, filename);
    const src = path.join(__dirname, '..', 'restaurant.db');
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
      try { getDb()._forceSave(); } catch(e) {}
      const size = fs.statSync(dest).size;
      res.json({ success: true, data: { filename, size, path: dest } });
    } else {
      res.status(404).json({ success: false, error: 'Database file not found' });
    }
  } catch(err) { res.status(500).json({ success: false, error: err.message }); }
});

app.get('/api/backups', (req, res) => {
  try {
    const backupsDir = path.join(__dirname, '..', 'backups');
    if (!fs.existsSync(backupsDir)) return res.json({ success: true, data: [] });
    const files = fs.readdirSync(backupsDir).filter(f => f.endsWith('.db')).map(f => {
      const stat = fs.statSync(path.join(backupsDir, f));
      return { filename: f, size: stat.size, created_at: stat.birthtime };
    }).sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
    res.json({ success: true, data: files });
  } catch(err) { res.status(500).json({ success: false, error: err.message }); }
});

const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDistPath));

app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(clientDistPath, 'index.html'), (err) => {
    if (err) {
      res.status(200).json({ message: 'Restaurant Management API is running. In development mode, please use the client dev server.' });
    }
  });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error'
  });
});

(async () => {
  await initDb();
  app.listen(PORT, () => {
    console.log(`Restaurant Management System running on port ${PORT}`);
  });
})();

module.exports = app;
