const express = require('express');
const router = express.Router();
const { getDb } = require('../db');
const { v4: uuidv4 } = require('uuid');

router.get('/orders', (req, res) => {
  try {
    const db = getDb();
    const { status, type, date, table_id } = req.query;

    let query = `
      SELECT o.*, t.table_number,
        (SELECT json_group_array(json_object('id', oi.id, 'recipe_id', oi.recipe_id, 'name', COALESCE(r.name, ''), 'quantity', oi.quantity, 'unit_price', oi.unit_price, 'subtotal', oi.subtotal, 'notes', oi.notes, 'modifier', oi.modifier))
         FROM order_items oi LEFT JOIN recipes r ON oi.recipe_id = r.id WHERE oi.order_id = o.id) as items
      FROM orders o
      LEFT JOIN tables t ON o.table_id = t.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      const statuses = status.split(',');
      query += ` AND o.status IN (${statuses.map(() => '?').join(',')})`;
      params.push(...statuses);
    }
    if (type) { query += ' AND o.type = ?'; params.push(type); }
    if (date) { query += ' AND date(o.created_at) = ?'; params.push(date); }
    if (table_id) { query += ' AND o.table_id = ?'; params.push(table_id); }

    query += ' ORDER BY o.created_at DESC';

    const orders = db.prepare(query).all(...params);

    res.json({ success: true, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/orders/:id', (req, res) => {
  try {
    const db = getDb();
    const order = db.prepare(`
      SELECT o.*, t.table_number,
        (SELECT json_group_array(json_object('id', oi.id, 'recipe_id', oi.recipe_id, 'name', COALESCE(r.name, ''), 'quantity', oi.quantity, 'unit_price', oi.unit_price, 'subtotal', oi.subtotal, 'notes', oi.notes, 'modifier', oi.modifier))
         FROM order_items oi LEFT JOIN recipes r ON oi.recipe_id = r.id WHERE oi.order_id = o.id) as items
      FROM orders o
      LEFT JOIN tables t ON o.table_id = t.id
      WHERE o.id = ?
    `).get(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    const payments = db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC').all(req.params.id);
    order.payments = payments;

    res.json({ success: true, data: order });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/orders', (req, res) => {
  try {
    const db = getDb();
    const { table_id, customer_id, type, items, notes, created_by } = req.body;

    const orderNumber = 'ORD-' + Date.now() + '-' + Math.floor(Math.random() * 1000);

    const result = db.prepare(`
      INSERT INTO orders (order_number, table_id, customer_id, type, status, total_amount, notes, created_by)
      VALUES (?, ?, ?, ?, 'pending', 0, ?, ?)
    `).run(orderNumber, table_id || null, customer_id || null, type || 'dinein', notes || null, created_by || null);

    const orderId = result.lastInsertRowid;
    let totalAmount = 0;

    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, recipe_id, quantity, unit_price, subtotal, notes, modifier)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    if (items && items.length > 0) {
      for (const item of items) {
        const recipe = db.prepare('SELECT selling_price FROM recipes WHERE id = ?').get(item.recipe_id);
        const unitPrice = item.unit_price || (recipe ? recipe.selling_price : 0);
        const subtotal = unitPrice * (item.quantity || 1);
        insertItem.run(orderId, item.recipe_id, item.quantity || 1, unitPrice, subtotal, item.notes || null, item.modifier || null);
        totalAmount += subtotal;
      }
    }

    db.prepare('UPDATE orders SET total_amount = ? WHERE id = ?').run(totalAmount, orderId);

    if (table_id) {
      db.prepare("UPDATE tables SET status = 'occupied' WHERE id = ?").run(table_id);
    }

    const order = db.prepare(`
      SELECT o.*, t.table_number,
        (SELECT json_group_array(json_object('id', oi.id, 'recipe_id', oi.recipe_id, 'name', COALESCE(r.name, ''), 'quantity', oi.quantity, 'unit_price', oi.unit_price, 'subtotal', oi.subtotal, 'notes', oi.notes, 'modifier', oi.modifier))
         FROM order_items oi LEFT JOIN recipes r ON oi.recipe_id = r.id WHERE oi.order_id = o.id) as items
      FROM orders o
      LEFT JOIN tables t ON o.table_id = t.id
      WHERE o.id = ?
    `).get(orderId);

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/orders/:id', (req, res) => {
  try {
    const db = getDb();
    const { status, payment_method, notes, items } = req.body;

    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    if (status) {
      db.prepare('UPDATE orders SET status = ?, notes = COALESCE(?, notes) WHERE id = ?').run(status, notes || null, req.params.id);

      if (existing.table_id && (status === 'paid' || status === 'cancelled')) {
        db.prepare("UPDATE tables SET status = 'free' WHERE id = ?").run(existing.table_id);
      }
    }

    if (payment_method) {
      db.prepare('UPDATE orders SET payment_method = ?, notes = COALESCE(?, notes) WHERE id = ?').run(payment_method, notes || null, req.params.id);
    }

    if (notes && !status && !payment_method) {
      db.prepare('UPDATE orders SET notes = ? WHERE id = ?').run(notes, req.params.id);
    }

    if (items && items.length > 0) {
      const insertItem = db.prepare(`
        INSERT INTO order_items (order_id, recipe_id, quantity, unit_price, subtotal, notes, modifier)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      let totalAmount = existing.total_amount || 0;

      for (const item of items) {
        if (item.id) {
          const existingItem = db.prepare('SELECT * FROM order_items WHERE id = ? AND order_id = ?').get(item.id, req.params.id);
          if (existingItem) {
            const oldSubtotal = existingItem.subtotal;
            const recipe = db.prepare('SELECT selling_price FROM recipes WHERE id = ?').get(item.recipe_id);
            const unitPrice = item.unit_price || (recipe ? recipe.selling_price : 0);
            const subtotal = unitPrice * (item.quantity || 1);
            db.prepare('UPDATE order_items SET recipe_id = ?, quantity = ?, unit_price = ?, subtotal = ?, notes = ?, modifier = ? WHERE id = ?')
              .run(item.recipe_id || existingItem.recipe_id, item.quantity || existingItem.quantity, unitPrice, subtotal, item.notes || existingItem.notes, item.modifier || null, item.id);
            totalAmount = totalAmount - oldSubtotal + subtotal;
          }
        } else {
          const recipe = db.prepare('SELECT selling_price FROM recipes WHERE id = ?').get(item.recipe_id);
          const unitPrice = item.unit_price || (recipe ? recipe.selling_price : 0);
          const subtotal = unitPrice * (item.quantity || 1);
          insertItem.run(req.params.id, item.recipe_id, item.quantity || 1, unitPrice, subtotal, item.notes || null, item.modifier || null);
          totalAmount += subtotal;
        }
      }

      db.prepare('UPDATE orders SET total_amount = ? WHERE id = ?').run(totalAmount, req.params.id);
    }

    const order = db.prepare(`
      SELECT o.*, t.table_number,
        (SELECT json_group_array(json_object('id', oi.id, 'recipe_id', oi.recipe_id, 'name', COALESCE(r.name, ''), 'quantity', oi.quantity, 'unit_price', oi.unit_price, 'subtotal', oi.subtotal, 'notes', oi.notes, 'modifier', oi.modifier))
         FROM order_items oi LEFT JOIN recipes r ON oi.recipe_id = r.id WHERE oi.order_id = o.id) as items
      FROM orders o
      LEFT JOIN tables t ON o.table_id = t.id
      WHERE o.id = ?
    `).get(req.params.id);

    res.json({ success: true, data: order });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/orders/:id/pay', (req, res) => {
  try {
    const db = getDb();
    const { payments, payment_method } = req.body;

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    if (order.status === 'paid') {
      return res.status(400).json({ success: false, error: 'Order already paid' });
    }

    // Auto-deduct inventory
    const orderItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(req.params.id);
    for (const item of orderItems) {
      const ingredients = db.prepare('SELECT * FROM recipe_ingredients WHERE recipe_id = ?').all(item.recipe_id);
      for (const ing of ingredients) {
        const totalConsumed = ing.quantity * item.quantity;
        const itemData = db.prepare('SELECT unit_cost FROM inventory_items WHERE id = ?').get(ing.item_id);
        const cost = itemData ? itemData.unit_cost : 0;
        db.prepare('UPDATE inventory_items SET current_stock = current_stock - ? WHERE id = ?').run(totalConsumed, ing.item_id);
        const batches = db.prepare('SELECT * FROM inventory_batches WHERE item_id = ? AND remaining > 0 ORDER BY received_date ASC').all(ing.item_id);
        let remaining = totalConsumed;
        for (const batch of batches) {
          if (remaining <= 0) break;
          const deduct = Math.min(remaining, batch.remaining);
          db.prepare('UPDATE inventory_batches SET remaining = remaining - ? WHERE id = ?').run(deduct, batch.id);
          remaining -= deduct;
        }
        db.prepare(`INSERT INTO inventory_transactions (item_id, type, quantity, unit_price, reference, reference_id) VALUES (?, 'out', ?, ?, 'sale', ?)`).run(ing.item_id, totalConsumed, cost, req.params.id);
      }
    }

    const insertPayment = db.prepare('INSERT INTO payments (order_id, amount, method, reference_number, card_last4) VALUES (?, ?, ?, ?, ?)');
    let totalPaid = 0;

    if (payments && payments.length > 0) {
      for (const pmt of payments) {
        insertPayment.run(req.params.id, pmt.amount, pmt.method || 'cash', pmt.reference_number || null, pmt.card_last4 || null);
        totalPaid += pmt.amount;
      }
    } else {
      insertPayment.run(req.params.id, order.total_amount, payment_method || 'cash', null, null);
      totalPaid = order.total_amount;
    }

    db.prepare("UPDATE orders SET status = 'paid', payment_status = 'paid', paid_at = datetime('now','localtime'), payment_method = COALESCE(?, payment_method) WHERE id = ?")
      .run(payment_method || null, req.params.id);

    if (order.table_id) {
      db.prepare("UPDATE tables SET status = 'free' WHERE id = ?").run(order.table_id);
    }

    if (order.customer_id) {
      db.prepare('UPDATE customers SET total_visits = total_visits + 1, total_spent = total_spent + ?, loyalty_points = loyalty_points + CAST(? AS INTEGER) WHERE id = ?')
        .run(totalPaid, Math.floor(totalPaid / 100), order.customer_id);

      const customer = db.prepare('SELECT loyalty_points FROM customers WHERE id = ?').get(order.customer_id);
      const tier = db.prepare('SELECT name FROM loyalty_tiers WHERE min_points <= ? AND max_points >= ? ORDER BY min_points DESC LIMIT 1').get(customer.loyalty_points, customer.loyalty_points);
      if (tier) {
        db.prepare('UPDATE customers SET loyalty_tier = ? WHERE id = ?').run(tier.name, order.customer_id);
      }
    }

    // Auto-post journal entry
    const orderId = req.params.id;
    const entryNum = 'AUTO-SALE-' + Date.now();
    const jeResult = db.prepare(`INSERT INTO journal_entries (entry_number, date, description, reference_type, reference_id) VALUES (?, date('now'), ?, 'sales', ?)`).run(entryNum, 'مبيعات طلب #' + orderId, orderId);

    let cashAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='101'").get();
    if (!cashAccount) { db.prepare("INSERT INTO accounts_chart (code, name_ar, type) VALUES ('101', 'النقدية', 'asset')").run(); cashAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='101'").get(); }
    let revenueAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='701'").get();
    if (!revenueAccount) { db.prepare("INSERT INTO accounts_chart (code, name_ar, type) VALUES ('701', 'إيرادات المبيعات', 'revenue')").run(); revenueAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='701'").get(); }
    let vatAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='445'").get();
    if (!vatAccount) { db.prepare("INSERT INTO accounts_chart (code, name_ar, type) VALUES ('445', 'ضريبة TVA', 'liability')").run(); vatAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='445'").get(); }

    const taxSetting = db.prepare("SELECT value FROM settings WHERE key='tax_rate'").get();
    const taxRate = taxSetting ? parseFloat(taxSetting.value) / 100 : 0;
    const taxAmount = taxRate > 0 ? (order.total_amount * taxRate) / (1 + taxRate) : 0;
    const netRevenue = order.total_amount - taxAmount;

    db.prepare(`INSERT INTO journal_lines (entry_id, account_id, debit, credit) VALUES (?, ?, ?, 0)`).run(jeResult.lastInsertRowid, cashAccount.id, order.total_amount);
    db.prepare(`INSERT INTO journal_lines (entry_id, account_id, debit, credit) VALUES (?, ?, 0, ?)`).run(jeResult.lastInsertRowid, revenueAccount.id, netRevenue);
    if (taxAmount > 0) {
      db.prepare(`INSERT INTO journal_lines (entry_id, account_id, debit, credit) VALUES (?, ?, 0, ?)`).run(jeResult.lastInsertRowid, vatAccount.id, taxAmount);
    }

    db.prepare('INSERT INTO invoice_logs (order_id, action) VALUES (?, ?)').run(req.params.id, 'create');

    res.json({ success: true, data: { total_paid: totalPaid, order_id: req.params.id } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/orders/:id/cancel', (req, res) => {
  try {
    const db = getDb();
    const { reason, cancelled_by } = req.body;

    if (!reason) {
      return res.status(400).json({ success: false, error: 'Cancellation reason is required' });
    }

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    if (order.status === 'cancelled') {
      return res.status(400).json({ success: false, error: 'Order already cancelled' });
    }

    db.prepare("UPDATE orders SET status = 'cancelled', notes = COALESCE(?, notes) WHERE id = ?").run(reason, req.params.id);

    if (order.table_id) {
      db.prepare("UPDATE tables SET status = 'free' WHERE id = ?").run(order.table_id);
    }

    db.prepare('INSERT INTO void_logs (order_id, reason, cancelled_by) VALUES (?, ?, ?)').run(req.params.id, reason, cancelled_by || null);

    db.prepare("INSERT INTO audit_logs (action, entity_type, entity_id, details, created_by) VALUES ('void_order', 'order', ?, ?, ?)").run(req.params.id, 'Cancellation: ' + reason, cancelled_by || null);

    db.prepare('INSERT INTO invoice_logs (order_id, action, reason, cancelled_by) VALUES (?, ?, ?, ?)').run(req.params.id, 'cancel', reason, cancelled_by || null);

    res.json({ success: true, data: { message: 'Order cancelled' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/orders/:id/items', (req, res) => {
  try {
    const db = getDb();
    const { items } = req.body;

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    if (order.status === 'paid' || order.status === 'cancelled') {
      return res.status(400).json({ success: false, error: 'Cannot modify paid or cancelled order' });
    }

    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, recipe_id, quantity, unit_price, subtotal, notes, modifier)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    let totalAmount = 0;

    const existingItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(req.params.id);
    for (const item of existingItems) {
      totalAmount += item.subtotal;
    }

    if (items && items.length > 0) {
      for (const item of items) {
        if (item.id) {
          const existingItem = db.prepare('SELECT * FROM order_items WHERE id = ? AND order_id = ?').get(item.id, req.params.id);
          if (existingItem) {
            totalAmount -= existingItem.subtotal;
            if (item._delete) {
              db.prepare('DELETE FROM order_items WHERE id = ?').run(item.id);
            } else {
              const recipe = db.prepare('SELECT selling_price FROM recipes WHERE id = ?').get(item.recipe_id);
              const unitPrice = item.unit_price || (recipe ? recipe.selling_price : 0);
              const subtotal = unitPrice * (item.quantity || 1);
              db.prepare('UPDATE order_items SET recipe_id = ?, quantity = ?, unit_price = ?, subtotal = ?, notes = ?, modifier = ? WHERE id = ?')
                .run(item.recipe_id || existingItem.recipe_id, item.quantity || existingItem.quantity, unitPrice, subtotal, item.notes || null, item.modifier || null, item.id);
              totalAmount += subtotal;
            }
          }
        } else {
          const recipe = db.prepare('SELECT selling_price FROM recipes WHERE id = ?').get(item.recipe_id);
          const unitPrice = item.unit_price || (recipe ? recipe.selling_price : 0);
          const subtotal = unitPrice * (item.quantity || 1);
          insertItem.run(req.params.id, item.recipe_id, item.quantity || 1, unitPrice, subtotal, item.notes || null, item.modifier || null);
          totalAmount += subtotal;
        }
      }
    }

    db.prepare('UPDATE orders SET total_amount = ? WHERE id = ?').run(totalAmount, req.params.id);

    const updatedOrder = db.prepare(`
      SELECT o.*, t.table_number,
        (SELECT json_group_array(json_object('id', oi.id, 'recipe_id', oi.recipe_id, 'name', COALESCE(r.name, ''), 'quantity', oi.quantity, 'unit_price', oi.unit_price, 'subtotal', oi.subtotal, 'notes', oi.notes, 'modifier', oi.modifier))
         FROM order_items oi LEFT JOIN recipes r ON oi.recipe_id = r.id WHERE oi.order_id = o.id) as items
      FROM orders o
      LEFT JOIN tables t ON o.table_id = t.id
      WHERE o.id = ?
    `).get(req.params.id);

    res.json({ success: true, data: updatedOrder });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/payments', (req, res) => {
  try {
    const db = getDb();
    const { date, method, order_id } = req.query;

    let query = 'SELECT p.*, o.order_number FROM payments p LEFT JOIN orders o ON p.order_id = o.id WHERE 1=1';
    const params = [];

    if (date) { query += ' AND date(p.created_at) = ?'; params.push(date); }
    if (method) { query += ' AND p.method = ?'; params.push(method); }
    if (order_id) { query += ' AND p.order_id = ?'; params.push(order_id); }

    query += ' ORDER BY p.created_at DESC';

    const payments = db.prepare(query).all(...params);
    res.json({ success: true, data: payments });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/menu', (req, res) => {
  try {
    const db = getDb();
    const items = db.prepare("SELECT r.* FROM recipes r WHERE r.status = 'active'").all();
    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/void-logs', (req, res) => {
  try {
    const db = getDb();
    const logs = db.prepare(`
      SELECT vl.*, o.order_number, o.total_amount
      FROM void_logs vl
      LEFT JOIN orders o ON vl.order_id = o.id
      ORDER BY vl.created_at DESC
    `).all();
    res.json({ success: true, data: logs });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
