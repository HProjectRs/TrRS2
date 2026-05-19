const express = require('express');
const router = express.Router();
const { getDb } = require('../db');
const { v4: uuidv4 } = require('uuid');

router.get('/', (req, res) => {
  try {
    const db = getDb();
    const { search, rating } = req.query;

    let query = 'SELECT s.*, (SELECT COUNT(*) FROM purchase_orders WHERE supplier_id = s.id) as order_count FROM suppliers s WHERE 1=1';
    const params = [];

    if (search) { query += ' AND (s.company_name LIKE ? OR s.contact_name LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    if (rating) { query += ' AND s.rating >= ?'; params.push(parseFloat(rating)); }

    query += ' ORDER BY s.company_name';

    const suppliers = db.prepare(query).all(...params);
    res.json({ success: true, data: suppliers });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const db = getDb();
    const { company_name, contact_name, phone, email, address, commercial_registry, payment_terms, notes } = req.body;

    if (!company_name) {
      return res.status(400).json({ success: false, error: 'company_name is required' });
    }

    const result = db.prepare(`
      INSERT INTO suppliers (company_name, contact_name, phone, email, address, commercial_registry, payment_terms, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(company_name, contact_name || null, phone || null, email || null, address || null, commercial_registry || null, payment_terms || null, notes || null);

    const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: supplier });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/comparison', (req, res) => {
  try {
    const db = getDb();
    const { item_id } = req.query;

    if (!item_id) {
      return res.status(400).json({ success: false, error: 'item_id is required' });
    }

    const comparison = db.prepare(`
      SELECT poi.unit_price, po.created_at as price_date, s.id as supplier_id, s.company_name,
        po.po_number, po.id as po_id
      FROM purchase_order_items poi
      JOIN purchase_orders po ON poi.po_id = po.id
      JOIN suppliers s ON po.supplier_id = s.id
      WHERE poi.item_id = ? AND po.status IN ('received', 'partial')
      ORDER BY po.created_at DESC
    `).all(item_id);

    const stats = db.prepare(`
      SELECT s.id, s.company_name, AVG(poi.unit_price) as avg_price, MIN(poi.unit_price) as min_price,
        MAX(poi.unit_price) as max_price, COUNT(*) as quotes
      FROM purchase_order_items poi
      JOIN purchase_orders po ON poi.po_id = po.id
      JOIN suppliers s ON po.supplier_id = s.id
      WHERE poi.item_id = ? AND po.status IN ('received', 'partial')
      GROUP BY s.id
      ORDER BY avg_price ASC
    `).all(item_id);

    res.json({ success: true, data: { history: comparison, by_supplier: stats } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const supplier = db.prepare(`
      SELECT s.*,
        (SELECT COUNT(*) FROM purchase_orders WHERE supplier_id = s.id) as order_count,
        (SELECT COALESCE(SUM(total_amount), 0) FROM purchase_orders WHERE supplier_id = s.id AND status IN ('received', 'partial')) as total_purchases
      FROM suppliers s WHERE s.id = ?
    `).get(req.params.id);

    if (!supplier) {
      return res.status(404).json({ success: false, error: 'Supplier not found' });
    }

    const purchaseOrders = db.prepare(`
      SELECT po.*,
        (SELECT json_group_array(json_object('id', poi.id, 'item_name', COALESCE(ii.name, ''), 'quantity_ordered', poi.quantity_ordered, 'quantity_received', poi.quantity_received, 'unit_price', poi.unit_price))
         FROM purchase_order_items poi LEFT JOIN inventory_items ii ON poi.item_id = ii.id WHERE poi.po_id = po.id) as items
      FROM purchase_orders po
      WHERE po.supplier_id = ?
      ORDER BY po.created_at DESC LIMIT 20
    `).all(req.params.id);

    supplier.purchase_orders = purchaseOrders;

    const items = db.prepare("SELECT * FROM inventory_items WHERE supplier_id = ?").all(req.params.id);
    supplier.items_supplied = items;

    res.json({ success: true, data: supplier });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const db = getDb();
    const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id);
    if (!supplier) {
      return res.status(404).json({ success: false, error: 'Supplier not found' });
    }

    const { company_name, contact_name, phone, email, address, commercial_registry, payment_terms, notes } = req.body;

    db.prepare(`
      UPDATE suppliers SET company_name = ?, contact_name = ?, phone = ?, email = ?,
        address = ?, commercial_registry = ?, payment_terms = ?, notes = ?
      WHERE id = ?
    `).run(
      company_name || supplier.company_name,
      contact_name !== undefined ? contact_name : supplier.contact_name,
      phone !== undefined ? phone : supplier.phone,
      email !== undefined ? email : supplier.email,
      address !== undefined ? address : supplier.address,
      commercial_registry !== undefined ? commercial_registry : supplier.commercial_registry,
      payment_terms !== undefined ? payment_terms : supplier.payment_terms,
      notes !== undefined ? notes : supplier.notes,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id);
    if (!supplier) {
      return res.status(404).json({ success: false, error: 'Supplier not found' });
    }

    const poCount = db.prepare('SELECT COUNT(*) as count FROM purchase_orders WHERE supplier_id = ?').get(req.params.id);
    const itemCount = db.prepare('SELECT COUNT(*) as count FROM inventory_items WHERE supplier_id = ?').get(req.params.id);

    if (poCount.count > 0 || itemCount.count > 0) {
      return res.status(400).json({ success: false, error: 'Cannot delete supplier with existing orders or items. Deactivate instead.' });
    }

    db.prepare('DELETE FROM suppliers WHERE id = ?').run(req.params.id);
    res.json({ success: true, data: { message: 'Supplier deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/:id/rating', (req, res) => {
  try {
    const db = getDb();
    const supplier = db.prepare('SELECT id, company_name, rating FROM suppliers WHERE id = ?').get(req.params.id);
    if (!supplier) {
      return res.status(404).json({ success: false, error: 'Supplier not found' });
    }

    res.json({ success: true, data: supplier });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/:id/rate', (req, res) => {
  try {
    const db = getDb();
    const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id);
    if (!supplier) {
      return res.status(404).json({ success: false, error: 'Supplier not found' });
    }

    const { rating } = req.body;
    if (rating === undefined || rating < 0 || rating > 5) {
      return res.status(400).json({ success: false, error: 'Rating must be between 0 and 5' });
    }

    db.prepare('UPDATE suppliers SET rating = ? WHERE id = ?').run(rating, req.params.id);

    const updated = db.prepare('SELECT id, company_name, rating FROM suppliers WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/purchase-orders', (req, res) => {
  try {
    const db = getDb();
    const { supplier_id, status, start_date, end_date } = req.query;

    let query = 'SELECT po.*, s.company_name as supplier_name FROM purchase_orders po LEFT JOIN suppliers s ON po.supplier_id = s.id WHERE 1=1';
    const params = [];

    if (supplier_id) { query += ' AND po.supplier_id = ?'; params.push(supplier_id); }
    if (status) { query += ' AND po.status = ?'; params.push(status); }
    if (start_date) { query += ' AND date(po.created_at) >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND date(po.created_at) <= ?'; params.push(end_date); }

    query += ' ORDER BY po.created_at DESC';

    const orders = db.prepare(query).all(...params);

    for (const order of orders) {
      const items = db.prepare(`
        SELECT poi.*, ii.name as item_name, ii.unit
        FROM purchase_order_items poi
        LEFT JOIN inventory_items ii ON poi.item_id = ii.id
        WHERE poi.po_id = ?
      `).all(order.id);
      order.items = items;
    }

    res.json({ success: true, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/purchase-orders', (req, res) => {
  try {
    const db = getDb();
    const { supplier_id, items, notes } = req.body;

    if (!supplier_id) {
      return res.status(400).json({ success: false, error: 'supplier_id is required' });
    }

    const poNumber = 'PO-' + Date.now();
    let totalAmount = 0;

    const result = db.prepare(`
      INSERT INTO purchase_orders (supplier_id, po_number, status, total_amount, notes)
      VALUES (?, ?, 'draft', 0, ?)
    `).run(supplier_id, poNumber, notes || null);

    const poId = result.lastInsertRowid;

    const insertItem = db.prepare(`
      INSERT INTO purchase_order_items (po_id, item_id, quantity_ordered, unit_price)
      VALUES (?, ?, ?, ?)
    `);

    if (items && items.length > 0) {
      for (const item of items) {
        insertItem.run(poId, item.item_id, item.quantity_ordered || 0, item.unit_price || 0);
        totalAmount += (item.quantity_ordered || 0) * (item.unit_price || 0);
      }
    }

    db.prepare('UPDATE purchase_orders SET total_amount = ? WHERE id = ?').run(totalAmount, poId);

    const po = db.prepare(`
      SELECT po.*, s.company_name as supplier_name,
        (SELECT json_group_array(json_object('id', poi.id, 'item_id', poi.item_id, 'item_name', COALESCE(ii.name, ''), 'quantity_ordered', poi.quantity_ordered, 'quantity_received', poi.quantity_received, 'unit_price', poi.unit_price))
         FROM purchase_order_items poi LEFT JOIN inventory_items ii ON poi.item_id = ii.id WHERE poi.po_id = po.id) as items
      FROM purchase_orders po LEFT JOIN suppliers s ON po.supplier_id = s.id WHERE po.id = ?
    `).get(poId);

    res.status(201).json({ success: true, data: po });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/purchase-orders/:id', (req, res) => {
  try {
    const db = getDb();
    const po = db.prepare(`
      SELECT po.*, s.company_name as supplier_name, s.contact_name, s.phone as supplier_phone, s.email as supplier_email
      FROM purchase_orders po LEFT JOIN suppliers s ON po.supplier_id = s.id WHERE po.id = ?
    `).get(req.params.id);

    if (!po) {
      return res.status(404).json({ success: false, error: 'Purchase order not found' });
    }

    const items = db.prepare(`
      SELECT poi.*, ii.name as item_name, ii.unit, ii.category,
        (ii.unit_cost * poi.quantity_ordered) as estimated_cost
      FROM purchase_order_items poi
      LEFT JOIN inventory_items ii ON poi.item_id = ii.id
      WHERE poi.po_id = ?
    `).all(po.id);

    po.items = items;
    res.json({ success: true, data: po });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/purchase-orders/:id/status', (req, res) => {
  try {
    const db = getDb();
    const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(req.params.id);
    if (!po) {
      return res.status(404).json({ success: false, error: 'Purchase order not found' });
    }

    const { status } = req.body;
    if (!['draft', 'sent', 'received', 'partial', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status' });
    }

    db.prepare('UPDATE purchase_orders SET status = ? WHERE id = ?').run(status, req.params.id);

    const updated = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/purchase-orders/:id/receive', (req, res) => {
  try {
    const db = getDb();
    const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(req.params.id);
    if (!po) {
      return res.status(404).json({ success: false, error: 'Purchase order not found' });
    }

    if (po.status === 'cancelled') {
      return res.status(400).json({ success: false, error: 'Cannot receive cancelled order' });
    }

    const { received_items } = req.body;

    const items = db.prepare('SELECT * FROM purchase_order_items WHERE po_id = ?').all(po.id);
    let allReceived = true;
    let anyReceived = false;

    let receivedTotalValue = 0;
    for (const item of items) {
      const receivedItem = received_items ? received_items.find(ri => ri.item_id === item.item_id || ri.id === item.id) : null;
      const receiveQty = receivedItem ? receivedItem.quantity_received : item.quantity_ordered;

      if (receiveQty > 0) {
        db.prepare('UPDATE purchase_order_items SET quantity_received = ? WHERE id = ?').run(receiveQty, item.id);

        db.prepare(`
          INSERT INTO inventory_transactions (item_id, type, quantity, unit_price, reference, reference_id, notes)
          VALUES (?, 'in', ?, ?, 'PO', ?, ?)
        `).run(item.item_id, receiveQty, item.unit_price, req.params.id, 'Received from PO #' + po.po_number);

        db.prepare('UPDATE inventory_items SET current_stock = current_stock + ?, unit_cost = ? WHERE id = ?')
          .run(receiveQty, item.unit_price, item.item_id);

        receivedTotalValue += receiveQty * item.unit_price;
        anyReceived = true;
      }

      if (receiveQty < item.quantity_ordered) {
        allReceived = false;
      }
    }

    const newStatus = allReceived ? 'received' : (anyReceived ? 'partial' : po.status);
    db.prepare("UPDATE purchase_orders SET status = ?, received_at = datetime('now','localtime') WHERE id = ?")
      .run(newStatus, req.params.id);

    const entryNum = 'AUTO-PO-' + Date.now();
    const jeResult = db.prepare(`INSERT INTO journal_entries (entry_number, date, description, reference_type, reference_id) VALUES (?, date('now'), ?, 'purchase', ?)`).run(entryNum, 'استلام مشتريات من أمر #' + po.po_number, Number(req.params.id));
    let invAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='301'").get();
    if (!invAccount) { db.prepare("INSERT INTO accounts_chart (code, name_ar, type) VALUES ('301', 'المخزون', 'asset')").run(); invAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='301'").get(); }
    let payableAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='401'").get();
    if (!payableAccount) { db.prepare("INSERT INTO accounts_chart (code, name_ar, type) VALUES ('401', 'الموردون', 'liability')").run(); payableAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='401'").get(); }
    if (receivedTotalValue > 0) {
      db.prepare(`INSERT INTO journal_lines (entry_id, account_id, debit, credit) VALUES (?, ?, ?, 0)`).run(jeResult.lastInsertRowid, invAccount.id, receivedTotalValue);
      db.prepare(`INSERT INTO journal_lines (entry_id, account_id, debit, credit) VALUES (?, ?, 0, ?)`).run(jeResult.lastInsertRowid, payableAccount.id, receivedTotalValue);
    }

    const updated = db.prepare(`
      SELECT po.*, s.company_name as supplier_name,
        (SELECT json_group_array(json_object('id', poi.id, 'item_name', COALESCE(ii.name, ''), 'quantity_ordered', poi.quantity_ordered, 'quantity_received', poi.quantity_received, 'unit_price', poi.unit_price))
         FROM purchase_order_items poi LEFT JOIN inventory_items ii ON poi.item_id = ii.id WHERE poi.po_id = po.id) as items
      FROM purchase_orders po LEFT JOIN suppliers s ON po.supplier_id = s.id WHERE po.id = ?
    `).get(req.params.id);

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
