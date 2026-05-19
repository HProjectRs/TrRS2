const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { getDb } = require('../db');
const { generateToken, authenticate } = require('../middleware/auth');

router.post('/login', (req, res) => {
  try {
    const db = getDb();
    const { username, password } = req.body;
    const hash = crypto.createHash('sha256').update(password).digest('hex');
    const user = db.prepare('SELECT * FROM users WHERE username = ? AND password_hash = ? AND active = 1').get(username, hash);
    if (!user) return res.status(401).json({ success: false, error: 'Invalid credentials' });
    const token = generateToken(user);
    res.json({ success: true, data: { token, user: { id: user.id, username: user.username, role: user.role } } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.post('/register', (req, res) => {
  try {
    const db = getDb();
    const { username, password, role } = req.body;
    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) return res.status(400).json({ success: false, error: 'Username exists' });
    const hash = crypto.createHash('sha256').update(password).digest('hex');
    db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run(username, hash, role || 'cashier');
    res.json({ success: true, data: { message: 'User created' } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/me', authenticate, (req, res) => {
  try {
    res.json({ success: true, data: req.user });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

module.exports = router;
