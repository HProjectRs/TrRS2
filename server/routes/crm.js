const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/customers', (req, res) => {
  try {
    const db = getDb();
    const { search, tier, phone } = req.query;

    let query = 'SELECT * FROM customers WHERE 1=1';
    const params = [];

    if (search) { query += ' AND (name LIKE ? OR phone LIKE ? OR email LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    if (tier) { query += ' AND loyalty_tier = ?'; params.push(tier); }
    if (phone) { query += ' AND phone = ?'; params.push(phone); }

    query += ' ORDER BY name';

    const customers = db.prepare(query).all(...params);

    for (const customer of customers) {
      const recentOrders = db.prepare("SELECT id, order_number, total_amount, status, created_at FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 5").all(customer.id);
      customer.recent_orders = recentOrders;
    }

    res.json({ success: true, data: customers });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/customers', (req, res) => {
  try {
    const db = getDb();
    const { name, phone, email, birthday, preferences, allergies, notes } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, error: 'name is required' });
    }

    if (phone) {
      const existing = db.prepare('SELECT id FROM customers WHERE phone = ?').get(phone);
      if (existing) {
        return res.status(400).json({ success: false, error: 'Customer with this phone already exists' });
      }
    }

    const result = db.prepare(`
      INSERT INTO customers (name, phone, email, birthday, preferences, allergies, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(name, phone || null, email || null, birthday || null, preferences || null, allergies || null, notes || null);

    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: customer });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/customers/:id', (req, res) => {
  try {
    const db = getDb();
    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);

    if (!customer) {
      return res.status(404).json({ success: false, error: 'Customer not found' });
    }

    const orders = db.prepare("SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 20").all(customer.id);
    const loyaltyTx = db.prepare("SELECT * FROM loyalty_transactions WHERE customer_id = ? ORDER BY created_at DESC LIMIT 20").all(customer.id);
    const tier = db.prepare("SELECT * FROM loyalty_tiers WHERE name = ?").get(customer.loyalty_tier);

    customer.orders = orders;
    customer.loyalty_transactions = loyaltyTx;
    customer.current_tier = tier;

    const nextTier = db.prepare("SELECT * FROM loyalty_tiers WHERE min_points > ? ORDER BY min_points ASC LIMIT 1").get(customer.loyalty_points);
    customer.next_tier = nextTier || null;

    res.json({ success: true, data: customer });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/customers/:id', (req, res) => {
  try {
    const db = getDb();
    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, error: 'Customer not found' });
    }

    const { name, phone, email, birthday, loyalty_points, loyalty_tier, preferences, allergies, notes } = req.body;

    db.prepare(`
      UPDATE customers SET name = ?, phone = ?, email = ?, birthday = ?,
        loyalty_points = ?, loyalty_tier = ?, preferences = ?, allergies = ?, notes = ?
      WHERE id = ?
    `).run(
      name || customer.name,
      phone !== undefined ? phone : customer.phone,
      email !== undefined ? email : customer.email,
      birthday !== undefined ? birthday : customer.birthday,
      loyalty_points !== undefined ? loyalty_points : customer.loyalty_points,
      loyalty_tier || customer.loyalty_tier,
      preferences !== undefined ? preferences : customer.preferences,
      allergies !== undefined ? allergies : customer.allergies,
      notes !== undefined ? notes : customer.notes,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/customers/:id/orders', (req, res) => {
  try {
    const db = getDb();
    const customer = db.prepare('SELECT id, name FROM customers WHERE id = ?').get(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, error: 'Customer not found' });
    }

    const { start_date, end_date } = req.query;

    let query = 'SELECT o.* FROM orders o WHERE o.customer_id = ?';
    const params = [req.params.id];

    if (start_date) { query += ' AND date(o.created_at) >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND date(o.created_at) <= ?'; params.push(end_date); }

    query += ' ORDER BY o.created_at DESC';

    const orders = db.prepare(query).all(...params);

    const summary = {
      total_orders: orders.length,
      total_spent: orders.reduce((s, o) => s + (o.total_amount || 0), 0),
      avg_order_value: orders.length > 0 ? orders.reduce((s, o) => s + (o.total_amount || 0), 0) / orders.length : 0
    };

    res.json({ success: true, data: { customer, summary, orders } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/customers/:id/loyalty', (req, res) => {
  try {
    const db = getDb();
    const customer = db.prepare('SELECT id, name, loyalty_points, loyalty_tier, total_visits, total_spent FROM customers WHERE id = ?').get(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, error: 'Customer not found' });
    }

    const tiers = db.prepare('SELECT * FROM loyalty_tiers ORDER BY min_points ASC').all();
    const transactions = db.prepare("SELECT * FROM loyalty_transactions WHERE customer_id = ? ORDER BY created_at DESC LIMIT 20").all(req.params.id);

    const currentTier = tiers.find(t => t.name === customer.loyalty_tier);
    const nextTier = tiers.find(t => t.min_points > customer.loyalty_points);

    res.json({
      success: true,
      data: {
        customer,
        tiers,
        transactions,
        current_tier: currentTier,
        next_tier: nextTier || null,
        points_to_next: nextTier ? nextTier.min_points - customer.loyalty_points : 0
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/customers/:id/loyalty/redeem', (req, res) => {
  try {
    const db = getDb();
    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, error: 'Customer not found' });
    }

    const { points, description } = req.body;

    if (!points || points <= 0) {
      return res.status(400).json({ success: false, error: 'Points must be positive' });
    }

    if (points > customer.loyalty_points) {
      return res.status(400).json({ success: false, error: `Insufficient points. Available: ${customer.loyalty_points}` });
    }

    db.prepare('UPDATE customers SET loyalty_points = loyalty_points - ? WHERE id = ?').run(points, req.params.id);

    db.prepare(`
      INSERT INTO loyalty_transactions (customer_id, points, type, description)
      VALUES (?, ?, 'redeem', ?)
    `).run(req.params.id, points, description || 'Points redeemed');

    const updated = db.prepare('SELECT id, name, loyalty_points, loyalty_tier FROM customers WHERE id = ?').get(req.params.id);

    res.json({ success: true, data: { customer: updated, points_redeemed: points } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/loyalty/tiers', (req, res) => {
  try {
    const db = getDb();
    const tiers = db.prepare('SELECT * FROM loyalty_tiers ORDER BY min_points ASC').all();

    for (const tier of tiers) {
      tier.customer_count = db.prepare('SELECT COUNT(*) as count FROM customers WHERE loyalty_tier = ?').get(tier.name).count;
    }

    res.json({ success: true, data: tiers });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/loyalty/tiers', (req, res) => {
  try {
    const db = getDb();
    const { name, min_points, max_points, discount_percent, benefits } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, error: 'name is required' });
    }

    const existing = db.prepare('SELECT id FROM loyalty_tiers WHERE name = ?').get(name);
    if (existing) {
      return res.status(400).json({ success: false, error: 'Tier name already exists' });
    }

    const result = db.prepare(`
      INSERT INTO loyalty_tiers (name, min_points, max_points, discount_percent, benefits)
      VALUES (?, ?, ?, ?, ?)
    `).run(name, min_points || 0, max_points || 999999, discount_percent || 0, benefits || null);

    const tier = db.prepare('SELECT * FROM loyalty_tiers WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: tier });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/campaigns', (req, res) => {
  try {
    const db = getDb();
    const { status, type } = req.query;

    let query = 'SELECT * FROM marketing_campaigns WHERE 1=1';
    const params = [];

    if (status) { query += ' AND status = ?'; params.push(status); }
    if (type) { query += ' AND type = ?'; params.push(type); }

    query += ' ORDER BY created_at DESC';

    const campaigns = db.prepare(query).all(...params);
    res.json({ success: true, data: campaigns });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/campaigns', (req, res) => {
  try {
    const db = getDb();
    const { name, type, target_tier, message } = req.body;

    if (!name || !type || !message) {
      return res.status(400).json({ success: false, error: 'name, type, and message are required' });
    }

    const result = db.prepare(`
      INSERT INTO marketing_campaigns (name, type, target_tier, message)
      VALUES (?, ?, ?, ?)
    `).run(name, type, target_tier || null, message);

    const campaign = db.prepare('SELECT * FROM marketing_campaigns WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: campaign });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/campaigns/:id/send', (req, res) => {
  try {
    const db = getDb();
    const campaign = db.prepare('SELECT * FROM marketing_campaigns WHERE id = ?').get(req.params.id);
    if (!campaign) return res.status(404).json({ success: false, error: 'Campaign not found' });
    let customers;
    if (campaign.target_tier && campaign.target_tier !== 'all') {
      customers = db.prepare("SELECT name, phone FROM customers WHERE loyalty_tier = ?").all(campaign.target_tier);
    } else {
      customers = db.prepare("SELECT name, phone FROM customers WHERE phone IS NOT NULL").all();
    }
    db.prepare('UPDATE marketing_campaigns SET sent_count = ?, sent_at = datetime(\'now\',\'localtime\'), status = \'sent\' WHERE id = ?').run(customers.length, req.params.id);
    res.json({ success: true, data: { recipients: customers.length, message: campaign.message, customers } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/customers/birthday/today', (req, res) => {
  try {
    const db = getDb();
    const customers = db.prepare("SELECT * FROM customers WHERE strftime('%m-%d', date_of_birth) = strftime('%m-%d', 'now')").all();
    res.json({ success: true, data: customers });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.post('/customers/import', (req, res) => {
  try {
    const db = getDb();
    const { customers } = req.body;
    let imported = 0;
    for (const c of customers) {
      db.prepare('INSERT INTO customers (name, phone, email) VALUES (?, ?, ?)').run(c.name, c.phone, c.email || '');
      imported++;
    }
    res.json({ success: true, data: { imported } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

module.exports = router;
