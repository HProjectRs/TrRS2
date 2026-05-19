const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/', (req, res) => {
  try {
    const db = getDb();
    const { area, status } = req.query;

    let query = 'SELECT t.*, CAST(COALESCE((SELECT COUNT(*) FROM orders o WHERE o.table_id = t.id AND o.status NOT IN (\'paid\', \'cancelled\')), 0) AS INTEGER) as active_orders, CASE WHEN t.occupied_since IS NOT NULL THEN CAST(round((julianday(\'now\',\'localtime\') - julianday(t.occupied_since)) * 1440) AS INTEGER) ELSE NULL END as occupancy_minutes FROM tables t WHERE 1=1';
    const params = [];

    if (area) { query += ' AND t.area = ?'; params.push(area); }
    if (status) { query += ' AND t.status = ?'; params.push(status); }

    query += ' ORDER BY t.table_number';

    const tables = db.prepare(query).all(...params);

    for (const table of tables) {
      const activeOrder = db.prepare(`
        SELECT o.id, o.order_number, o.total_amount, o.created_at,
          (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as items_count
        FROM orders o WHERE o.table_id = ? AND o.status NOT IN ('paid', 'cancelled')
        ORDER BY o.created_at DESC LIMIT 1
      `).get(table.id);
      table.current_order = activeOrder || null;
    }

    res.json({ success: true, data: tables });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const db = getDb();
    const { table_number, capacity, area, x_pos, y_pos } = req.body;

    const existing = db.prepare('SELECT id FROM tables WHERE table_number = ?').get(table_number);
    if (existing) {
      return res.status(400).json({ success: false, error: 'Table number already exists' });
    }

    const result = db.prepare(`
      INSERT INTO tables (table_number, capacity, area, x_pos, y_pos)
      VALUES (?, ?, ?, ?, ?)
    `).run(table_number, capacity || 4, area || 'indoor', x_pos || 0, y_pos || 0);

    const table = db.prepare('SELECT * FROM tables WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: table });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const db = getDb();
    const table = db.prepare('SELECT * FROM tables WHERE id = ?').get(req.params.id);
    if (!table) {
      return res.status(404).json({ success: false, error: 'Table not found' });
    }

    const { table_number, capacity, area, status, x_pos, y_pos } = req.body;

    if (table_number && table_number !== table.table_number) {
      const existing = db.prepare('SELECT id FROM tables WHERE table_number = ? AND id != ?').get(table_number, req.params.id);
      if (existing) {
        return res.status(400).json({ success: false, error: 'Table number already in use' });
      }
    }

    db.prepare(`
      UPDATE tables SET table_number = ?, capacity = ?, area = ?, status = ?, x_pos = ?, y_pos = ?
      WHERE id = ?
    `).run(
      table_number || table.table_number,
      capacity !== undefined ? capacity : table.capacity,
      area || table.area,
      status || table.status,
      x_pos !== undefined ? x_pos : table.x_pos,
      y_pos !== undefined ? y_pos : table.y_pos,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM tables WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const table = db.prepare('SELECT * FROM tables WHERE id = ?').get(req.params.id);
    if (!table) {
      return res.status(404).json({ success: false, error: 'Table not found' });
    }

    const activeOrders = db.prepare("SELECT COUNT(*) as count FROM orders WHERE table_id = ? AND status NOT IN ('paid', 'cancelled')").get(req.params.id);
    if (activeOrders.count > 0) {
      return res.status(400).json({ success: false, error: 'Cannot delete table with active orders' });
    }

    db.prepare('DELETE FROM tables WHERE id = ?').run(req.params.id);
    res.json({ success: true, data: { message: 'Table deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/:id/occupy', (req, res) => {
  try {
    const db = getDb();
    db.prepare("UPDATE tables SET status='occupied', occupied_since=datetime('now','localtime') WHERE id=?").run(req.params.id);
    const table = db.prepare('SELECT * FROM tables WHERE id=?').get(req.params.id);
    res.json({ success: true, data: table });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.put('/:id/free', (req, res) => {
  try {
    const db = getDb();
    db.prepare("UPDATE tables SET status='free', occupied_since=NULL WHERE id=?").run(req.params.id);
    const table = db.prepare('SELECT * FROM tables WHERE id=?').get(req.params.id);
    res.json({ success: true, data: table });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.put('/:id/status', (req, res) => {
  try {
    const db = getDb();
    const table = db.prepare('SELECT * FROM tables WHERE id = ?').get(req.params.id);
    if (!table) {
      return res.status(404).json({ success: false, error: 'Table not found' });
    }

    const { status } = req.body;
    if (!['free', 'occupied', 'reserved', 'maintenance'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status' });
    }

    db.prepare('UPDATE tables SET status = ? WHERE id = ?').run(status, req.params.id);

    const updated = db.prepare('SELECT * FROM tables WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/reservations', (req, res) => {
  try {
    const db = getDb();
    const { date, status, table_id } = req.query;

    let query = 'SELECT r.*, t.table_number FROM reservations r LEFT JOIN tables t ON r.table_id = t.id WHERE 1=1';
    const params = [];

    if (date) { query += ' AND r.reservation_date = ?'; params.push(date); }
    if (status) { query += ' AND r.status = ?'; params.push(status); }
    if (table_id) { query += ' AND r.table_id = ?'; params.push(table_id); }

    query += ' ORDER BY r.reservation_date, r.reservation_time';

    const reservations = db.prepare(query).all(...params);
    res.json({ success: true, data: reservations });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/reservations', (req, res) => {
  try {
    const db = getDb();
    const { table_id, customer_name, phone, guest_count, reservation_date, reservation_time, notes } = req.body;

    if (!customer_name || !reservation_date || !reservation_time) {
      return res.status(400).json({ success: false, error: 'customer_name, reservation_date, and reservation_time are required' });
    }

    if (table_id) {
      const table = db.prepare('SELECT * FROM tables WHERE id = ?').get(table_id);
      if (!table) {
        return res.status(404).json({ success: false, error: 'Table not found' });
      }

      if (guest_count > table.capacity) {
        return res.status(400).json({ success: false, error: `Table capacity (${table.capacity}) exceeded` });
      }

      const conflicting = db.prepare(`
        SELECT COUNT(*) as count FROM reservations
        WHERE table_id = ? AND reservation_date = ? AND reservation_time = ? AND status IN ('pending', 'confirmed')
      `).get(table_id, reservation_date, reservation_time);

      if (conflicting.count > 0) {
        return res.status(400).json({ success: false, error: 'Table already reserved for this time' });
      }
    }

    const result = db.prepare(`
      INSERT INTO reservations (table_id, customer_name, phone, guest_count, reservation_date, reservation_time, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(table_id || null, customer_name, phone || null, guest_count || 1, reservation_date, reservation_time, notes || null);

    const reservation = db.prepare('SELECT r.*, t.table_number FROM reservations r LEFT JOIN tables t ON r.table_id = t.id WHERE r.id = ?').get(result.lastInsertRowid);

    if (phone) {
      const birthdayCustomer = db.prepare("SELECT * FROM customers WHERE phone = ? AND strftime('%m-%d', date_of_birth) = strftime('%m-%d', 'now')").get(phone);
      if (birthdayCustomer) {
        reservation.birthday_notified = true;
      }
    }

    if (reservation.table_id) {
      db.prepare("UPDATE tables SET status = 'reserved' WHERE id = ?").run(reservation.table_id);
    }

    res.status(201).json({ success: true, data: reservation });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/reservations/:id', (req, res) => {
  try {
    const db = getDb();
    const reservation = db.prepare('SELECT * FROM reservations WHERE id = ?').get(req.params.id);
    if (!reservation) {
      return res.status(404).json({ success: false, error: 'Reservation not found' });
    }

    const { status, table_id, customer_name, phone, guest_count, notes } = req.body;

    db.prepare(`
      UPDATE reservations SET status = COALESCE(?, status), table_id = COALESCE(?, table_id),
        customer_name = COALESCE(?, customer_name), phone = COALESCE(?, phone),
        guest_count = COALESCE(?, guest_count), notes = COALESCE(?, notes)
      WHERE id = ?
    `).run(
      status || null, table_id !== undefined ? table_id : null,
      customer_name || null, phone !== undefined ? phone : null,
      guest_count || null, notes !== undefined ? notes : null,
      req.params.id
    );

    if (status === 'seated') {
      if (reservation.table_id) {
        db.prepare("UPDATE tables SET status = 'occupied' WHERE id = ?").run(reservation.table_id);
      }
    } else if (status === 'cancelled') {
      if (reservation.table_id) {
        const otherReservations = db.prepare("SELECT COUNT(*) as count FROM reservations WHERE table_id = ? AND status IN ('pending', 'confirmed') AND id != ?").get(reservation.table_id, req.params.id);
        if (otherReservations.count === 0) {
          db.prepare("UPDATE tables SET status = 'free' WHERE id = ?").run(reservation.table_id);
        }
      }
    }

    const updated = db.prepare('SELECT r.*, t.table_number FROM reservations r LEFT JOIN tables t ON r.table_id = t.id WHERE r.id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/waitlist', (req, res) => {
  try {
    const db = getDb();
    const { status } = req.query;

    let query = 'SELECT * FROM waitlist WHERE 1=1';
    const params = [];

    if (status) { query += ' AND status = ?'; params.push(status); }
    query += ' AND status != \'cancelled\' ORDER BY requested_at ASC';

    const entries = db.prepare(query).all(...params);
    res.json({ success: true, data: entries });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/waitlist', (req, res) => {
  try {
    const db = getDb();
    const { customer_name, phone, guest_count } = req.body;

    if (!customer_name) {
      return res.status(400).json({ success: false, error: 'customer_name is required' });
    }

    const result = db.prepare(`
      INSERT INTO waitlist (customer_name, phone, guest_count)
      VALUES (?, ?, ?)
    `).run(customer_name, phone || null, guest_count || 1);

    const entry = db.prepare('SELECT * FROM waitlist WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: entry });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/waitlist/:id/notify', (req, res) => {
  try {
    const db = getDb();
    const entry = db.prepare('SELECT * FROM waitlist WHERE id = ?').get(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, error: 'Waitlist entry not found' });
    }

    db.prepare("UPDATE waitlist SET notified = 1, status = 'notified' WHERE id = ?").run(req.params.id);

    const updated = db.prepare('SELECT * FROM waitlist WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/:id/history', (req, res) => {
  try {
    const db = getDb();
    const table = db.prepare('SELECT * FROM tables WHERE id = ?').get(req.params.id);
    if (!table) {
      return res.status(404).json({ success: false, error: 'Table not found' });
    }

    const orders = db.prepare(`
      SELECT o.*,
        (SELECT json_group_array(json_object('id', oi.id, 'name', COALESCE(r.name, ''), 'quantity', oi.quantity, 'subtotal', oi.subtotal))
         FROM order_items oi LEFT JOIN recipes r ON oi.recipe_id = r.id WHERE oi.order_id = o.id) as items
      FROM orders o
      WHERE o.table_id = ?
      ORDER BY o.created_at DESC
      LIMIT 50
    `).all(req.params.id);

    const totalRevenue = db.prepare("SELECT COALESCE(SUM(total_amount), 0) as total FROM orders WHERE table_id = ? AND status = 'paid'").get(req.params.id);

    res.json({
      success: true,
      data: {
        table,
        orders,
        total_revenue: totalRevenue.total,
        total_orders: orders.length
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
