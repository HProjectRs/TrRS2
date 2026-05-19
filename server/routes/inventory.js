const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/', (req, res) => {
  try {
    const db = getDb();
    const { category, search, supplier_id } = req.query;

    let query = 'SELECT ii.*, s.company_name as supplier_name FROM inventory_items ii LEFT JOIN suppliers s ON ii.supplier_id = s.id WHERE 1=1';
    const params = [];

    if (category) { query += ' AND ii.category = ?'; params.push(category); }
    if (search) { query += ' AND (ii.name LIKE ? OR ii.barcode LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    if (supplier_id) { query += ' AND ii.supplier_id = ?'; params.push(supplier_id); }

    query += ' ORDER BY ii.name';

    const items = db.prepare(query).all(...params);
    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/transactions', (req, res) => {
  try {
    const db = getDb();
    const { type, item_id, start_date, end_date } = req.query;

    let query = 'SELECT it.*, ii.name as item_name FROM inventory_transactions it LEFT JOIN inventory_items ii ON it.item_id = ii.id WHERE 1=1';
    const params = [];

    if (type) { query += ' AND it.type = ?'; params.push(type); }
    if (item_id) { query += ' AND it.item_id = ?'; params.push(item_id); }
    if (start_date) { query += ' AND date(it.created_at) >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND date(it.created_at) <= ?'; params.push(end_date); }

    query += ' ORDER BY it.created_at DESC';

    const transactions = db.prepare(query).all(...params);
    res.json({ success: true, data: transactions });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/transactions', (req, res) => {
  try {
    const db = getDb();
    const { item_id, type, quantity, unit_price, reference, reference_id, notes, created_by } = req.body;

    const item = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(item_id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Item not found' });
    }

    const result = db.prepare(`
      INSERT INTO inventory_transactions (item_id, type, quantity, unit_price, reference, reference_id, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(item_id, type, quantity, unit_price || item.unit_cost || 0, reference || null, reference_id || null, notes || null, created_by || null);

    if (type === 'in') {
      db.prepare('UPDATE inventory_items SET current_stock = current_stock + ?, unit_cost = CASE WHEN ? > 0 THEN ? ELSE unit_cost END WHERE id = ?')
        .run(quantity, unit_price || 0, unit_price || item.unit_cost || 0, item_id);
      db.prepare(`INSERT INTO inventory_batches (item_id, quantity, remaining, unit_cost, received_date, expiry_date, po_id) VALUES (?, ?, ?, ?, date('now'), ?, ?)`)
        .run(item_id, quantity, quantity, unit_price || item.unit_cost || 0, req.body.expiry_date || null, reference_id || null);
    } else if (type === 'out' || type === 'waste') {
      db.prepare('UPDATE inventory_items SET current_stock = MAX(0, current_stock - ?) WHERE id = ?').run(quantity, item_id);

      if (type === 'out') {
        const batches = db.prepare('SELECT * FROM inventory_batches WHERE item_id = ? AND remaining > 0 ORDER BY received_date ASC').all(item_id);
        let remaining = quantity;
        for (const batch of batches) {
          if (remaining <= 0) break;
          const deduct = Math.min(remaining, batch.remaining);
          db.prepare('UPDATE inventory_batches SET remaining = remaining - ? WHERE id = ?').run(deduct, batch.id);
          remaining -= deduct;
        }
      }

      if (type === 'waste') {
        const wasteCost = (unit_price || item.unit_cost || 0) * quantity;
        db.prepare('INSERT INTO waste_records (item_id, quantity, reason, cost, responsible, notes) VALUES (?, ?, ?, ?, ?, ?)')
          .run(item_id, quantity, notes || 'Auto-recorded from transaction', wasteCost, created_by || null, notes || null);
      }
    } else if (type === 'transfer') {
      const { destination_item_id } = req.body;
      if (destination_item_id) {
        db.prepare('UPDATE inventory_items SET current_stock = current_stock - ? WHERE id = ?').run(quantity, item_id);
        db.prepare('UPDATE inventory_items SET current_stock = current_stock + ? WHERE id = ?').run(quantity, destination_item_id);
      }
    }

    const transaction = db.prepare('SELECT * FROM inventory_transactions WHERE id = ?').get(result.lastInsertRowid);
    const updatedItem = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(item_id);

    res.status(201).json({ success: true, data: { transaction, item: updatedItem } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/alerts/low-stock', (req, res) => {
  try {
    const db = getDb();
    const items = db.prepare(`
      SELECT ii.*, s.company_name as supplier_name,
        (ii.current_stock / CASE WHEN ii.min_stock_level = 0 THEN 1 ELSE ii.min_stock_level END) as stock_ratio
      FROM inventory_items ii
      LEFT JOIN suppliers s ON ii.supplier_id = s.id
      WHERE ii.current_stock <= ii.min_stock_level AND ii.min_stock_level > 0
      ORDER BY stock_ratio ASC
    `).all();

    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/alerts/expiring', (req, res) => {
  try {
    const db = getDb();
    const days = parseInt(req.query.days) || 30;

    const items = db.prepare(`
      SELECT ii.*, s.company_name as supplier_name,
        julianday(ii.expiry_date) - julianday('now') as days_until_expiry
      FROM inventory_items ii
      LEFT JOIN suppliers s ON ii.supplier_id = s.id
      WHERE ii.expiry_date IS NOT NULL
        AND julianday(ii.expiry_date) - julianday('now') BETWEEN 0 AND ?
      ORDER BY ii.expiry_date ASC
    `).all(days);

    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/waste', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date, item_id } = req.query;

    let query = 'SELECT wr.*, ii.name as item_name FROM waste_records wr LEFT JOIN inventory_items ii ON wr.item_id = ii.id WHERE 1=1';
    const params = [];

    if (start_date) { query += ' AND date(wr.recorded_at) >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND date(wr.recorded_at) <= ?'; params.push(end_date); }
    if (item_id) { query += ' AND wr.item_id = ?'; params.push(item_id); }

    query += ' ORDER BY wr.recorded_at DESC';

    const records = db.prepare(query).all(...params);
    res.json({ success: true, data: records });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/waste', (req, res) => {
  try {
    const db = getDb();
    const { item_id, quantity, reason, responsible, notes } = req.body;

    const item = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(item_id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Item not found' });
    }

    const cost = (item.unit_cost || 0) * quantity;

    const result = db.prepare(`
      INSERT INTO waste_records (item_id, quantity, reason, cost, responsible, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(item_id, quantity, reason || null, cost, responsible || null, notes || null);

    db.prepare('UPDATE inventory_items SET current_stock = MAX(0, current_stock - ?) WHERE id = ?').run(quantity, item_id);

    db.prepare(`
      INSERT INTO inventory_transactions (item_id, type, quantity, unit_price, reference, reference_id, notes, created_by)
      VALUES (?, 'waste', ?, ?, 'waste', ?, ?, ?)
    `).run(item_id, quantity, item.unit_cost || 0, result.lastInsertRowid, notes || null, responsible || null);

    const record = db.prepare(`
      SELECT wr.*, ii.name as item_name FROM waste_records wr
      LEFT JOIN inventory_items ii ON wr.item_id = ii.id WHERE wr.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ success: true, data: record });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/stock-count', (req, res) => {
  try {
    const db = getDb();
    const { item_id, actual_qty, counted_by, notes } = req.body;

    const item = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(item_id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Item not found' });
    }

    const expectedQty = item.current_stock;
    const variance = actual_qty - expectedQty;

    const result = db.prepare(`
      INSERT INTO stock_counts (item_id, expected_qty, actual_qty, variance, counted_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(item_id, expectedQty, actual_qty, variance, counted_by || null);

    db.prepare('UPDATE inventory_items SET current_stock = ? WHERE id = ?').run(actual_qty, item_id);

    if (variance !== 0) {
      const transactionType = variance > 0 ? 'in' : 'out';
      db.prepare(`
        INSERT INTO inventory_transactions (item_id, type, quantity, unit_price, reference, reference_id, notes, created_by)
        VALUES (?, ?, ?, ?, 'stock_count', ?, ?, ?)
      `).run(item_id, transactionType, Math.abs(variance), item.unit_cost || 0, result.lastInsertRowid, notes || 'Stock count adjustment', counted_by || null);
    }

    const record = db.prepare(`
      SELECT sc.*, ii.name as item_name FROM stock_counts sc
      LEFT JOIN inventory_items ii ON sc.item_id = ii.id WHERE sc.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ success: true, data: record });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/stock-counts', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date, item_id } = req.query;

    let query = 'SELECT sc.*, ii.name as item_name FROM stock_counts sc LEFT JOIN inventory_items ii ON sc.item_id = ii.id WHERE 1=1';
    const params = [];

    if (start_date) { query += ' AND date(sc.counted_at) >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND date(sc.counted_at) <= ?'; params.push(end_date); }
    if (item_id) { query += ' AND sc.item_id = ?'; params.push(item_id); }

    query += ' ORDER BY sc.counted_at DESC';

    const counts = db.prepare(query).all(...params);
    res.json({ success: true, data: counts });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/cogs', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;
    if (!start_date || !end_date) return res.status(400).json({ success: false, error: 'start_date and end_date required' });
    const cogs = db.prepare(`SELECT SUM(it.quantity * it.unit_price) as total_cogs FROM inventory_transactions it WHERE it.type = 'out' AND date(it.created_at) BETWEEN ? AND ?`).get(start_date, end_date);
    res.json({ success: true, data: { total_cogs: cogs.total_cogs || 0, start_date, end_date } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/stock-value', (req, res) => {
  try {
    const db = getDb();
    const items = db.prepare(`
      SELECT
        SUM(current_stock * unit_cost) as total_value,
        COUNT(*) as total_items,
        SUM(CASE WHEN current_stock <= min_stock_level AND min_stock_level > 0 THEN 1 ELSE 0 END) as low_stock_count
      FROM inventory_items
    `).get();

    const byCategory = db.prepare(`
      SELECT category, SUM(current_stock * unit_cost) as value, COUNT(*) as count
      FROM inventory_items
      GROUP BY category
    `).all();

    res.json({ success: true, data: { ...items, by_category: byCategory } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/items/:id/price', (req, res) => {
  try {
    const db = getDb();
    const { unit_cost } = req.body;
    const itemId = req.params.id;
    db.prepare('UPDATE inventory_items SET unit_cost = ? WHERE id = ?').run(unit_cost, itemId);
    const affectedRecipes = db.prepare('SELECT DISTINCT recipe_id FROM recipe_ingredients WHERE item_id = ?').all(itemId);
    for (const r of affectedRecipes) {
      const ingredients = db.prepare(`SELECT ri.quantity, ii.unit_cost FROM recipe_ingredients ri JOIN inventory_items ii ON ri.item_id = ii.id WHERE ri.recipe_id = ?`).all(r.recipe_id);
      let totalCost = 0;
      for (const ing of ingredients) totalCost += ing.quantity * ing.unit_cost;
      const recipe = db.prepare('SELECT selling_price FROM recipes WHERE id = ?').get(r.recipe_id);
      const foodCostPct = recipe && recipe.selling_price > 0 ? (totalCost / recipe.selling_price) * 100 : 0;
      db.prepare('UPDATE recipes SET cost_price = ?, food_cost_pct = ? WHERE id = ?').run(totalCost, foodCostPct, r.recipe_id);
    }
    res.json({ success: true, data: { affected_recipes: affectedRecipes.length } });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const item = db.prepare(`
      SELECT ii.*, s.company_name as supplier_name
      FROM inventory_items ii
      LEFT JOIN suppliers s ON ii.supplier_id = s.id
      WHERE ii.id = ?
    `).get(req.params.id);

    if (!item) {
      return res.status(404).json({ success: false, error: 'Item not found' });
    }

    const transactions = db.prepare('SELECT * FROM inventory_transactions WHERE item_id = ? ORDER BY created_at DESC LIMIT 50').all(req.params.id);
    item.recent_transactions = transactions;

    res.json({ success: true, data: item });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const db = getDb();
    const { name, category, unit, barcode, min_stock_level, current_stock, unit_cost, supplier_id, expiry_date, batch_number, storage_location } = req.body;

    const result = db.prepare(`
      INSERT INTO inventory_items (name, category, unit, barcode, min_stock_level, current_stock, unit_cost, supplier_id, expiry_date, batch_number, storage_location)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(name, category || null, unit || 'piece', barcode || null, min_stock_level || 0, current_stock || 0, unit_cost || 0, supplier_id || null, expiry_date || null, batch_number || null, storage_location || null);

    if (current_stock > 0) {
      db.prepare(`
        INSERT INTO inventory_transactions (item_id, type, quantity, unit_price, reference, notes, created_by)
        VALUES (?, 'in', ?, ?, 'initial', 'Initial stock', ?)
      `).run(result.lastInsertRowid, current_stock, unit_cost || 0, req.headers['x-user'] || 'system');
    }

    const item = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: item });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const db = getDb();
    const item = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Item not found' });
    }

    const { name, category, unit, barcode, min_stock_level, current_stock, unit_cost, supplier_id, expiry_date, batch_number, storage_location } = req.body;

    db.prepare(`
      UPDATE inventory_items SET name = ?, category = ?, unit = ?, barcode = ?, min_stock_level = ?,
        current_stock = ?, unit_cost = ?, supplier_id = ?, expiry_date = ?, batch_number = ?, storage_location = ?
      WHERE id = ?
    `).run(
      name || item.name, category || item.category, unit || item.unit, barcode || item.barcode,
      min_stock_level !== undefined ? min_stock_level : item.min_stock_level,
      current_stock !== undefined ? current_stock : item.current_stock,
      unit_cost !== undefined ? unit_cost : item.unit_cost,
      supplier_id !== undefined ? supplier_id : item.supplier_id,
      expiry_date !== undefined ? expiry_date : item.expiry_date,
      batch_number !== undefined ? batch_number : item.batch_number,
      storage_location !== undefined ? storage_location : item.storage_location,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const item = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Item not found' });
    }

    const txCount = db.prepare('SELECT COUNT(*) as count FROM inventory_transactions WHERE item_id = ?').get(req.params.id);
    if (txCount.count > 0) {
      return res.status(400).json({ success: false, error: 'Cannot delete item with existing transactions. Deactivate it instead.' });
    }

    db.prepare('DELETE FROM inventory_items WHERE id = ?').run(req.params.id);
    res.json({ success: true, data: { message: 'Item deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
