const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/zones', (req, res) => {
  try {
    const db = getDb();
    const { status } = req.query;

    let query = 'SELECT dz.*, (SELECT COUNT(*) FROM delivery_orders WHERE zone_id = dz.id AND date(created_at) = date(\'now\')) as today_orders FROM delivery_zones dz WHERE 1=1';
    const params = [];

    if (status) { query += ' AND dz.status = ?'; params.push(status); }

    query += ' ORDER BY dz.name';

    const zones = db.prepare(query).all(...params);
    res.json({ success: true, data: zones });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/zones', (req, res) => {
  try {
    const db = getDb();
    const { name, fee, min_order_amount, estimated_time } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, error: 'name is required' });
    }

    const result = db.prepare(`
      INSERT INTO delivery_zones (name, fee, min_order_amount, estimated_time)
      VALUES (?, ?, ?, ?)
    `).run(name, fee || 0, min_order_amount || 0, estimated_time || 30);

    const zone = db.prepare('SELECT * FROM delivery_zones WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: zone });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/drivers', (req, res) => {
  try {
    const db = getDb();
    const { status } = req.query;

    let query = 'SELECT d.*, (SELECT COUNT(*) FROM delivery_orders WHERE driver_id = d.id AND date(created_at) = date(\'now\')) as today_deliveries FROM drivers d WHERE 1=1';
    const params = [];

    if (status) { query += ' AND d.status = ?'; params.push(status); }

    query += ' ORDER BY d.name';

    const drivers = db.prepare(query).all(...params);

    for (const driver of drivers) {
      const activeOrder = db.prepare(`
        SELECT do.*, o.order_number FROM delivery_orders do
        JOIN orders o ON do.order_id = o.id
        WHERE do.driver_id = ? AND do.status NOT IN ('delivered', 'cancelled')
        ORDER BY do.created_at DESC LIMIT 1
      `).get(driver.id);
      driver.current_order = activeOrder || null;
    }

    res.json({ success: true, data: drivers });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/drivers', (req, res) => {
  try {
    const db = getDb();
    const { name, phone, vehicle_type, plate_number, salary_type, salary_amount, employee_id } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, error: 'name is required' });
    }

    const result = db.prepare(`
      INSERT INTO drivers (name, phone, vehicle_type, plate_number, salary_type, salary_amount, driver_employee_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(name, phone || null, vehicle_type || null, plate_number || null, salary_type || 'fixed', salary_amount || 0, employee_id || null);

    const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: driver });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/drivers/:id/status', (req, res) => {
  try {
    const db = getDb();
    const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(req.params.id);
    if (!driver) {
      return res.status(404).json({ success: false, error: 'Driver not found' });
    }

    const { status } = req.body;
    if (!['available', 'busy', 'offline'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status' });
    }

    db.prepare('UPDATE drivers SET status = ? WHERE id = ?').run(status, req.params.id);

    const updated = db.prepare('SELECT * FROM drivers WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/orders', (req, res) => {
  try {
    const db = getDb();
    const { status, driver_id, zone_id, date } = req.query;

    let query = `
      SELECT do.*, o.order_number, o.total_amount, o.created_at as order_created_at,
        d.name as driver_name, d.phone as driver_phone, d.plate_number,
        dz.name as zone_name
      FROM delivery_orders do
      JOIN orders o ON do.order_id = o.id
      LEFT JOIN drivers d ON do.driver_id = d.id
      LEFT JOIN delivery_zones dz ON do.zone_id = dz.id
      WHERE 1=1
    `;
    const params = [];

    if (status) { query += ' AND do.status = ?'; params.push(status); }
    if (driver_id) { query += ' AND do.driver_id = ?'; params.push(driver_id); }
    if (zone_id) { query += ' AND do.zone_id = ?'; params.push(zone_id); }
    if (date) { query += ' AND date(do.created_at) = ?'; params.push(date); }

    query += ' ORDER BY do.created_at DESC';

    const orders = db.prepare(query).all(...params);
    res.json({ success: true, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/orders', (req, res) => {
  try {
    const db = getDb();
    const { order_id, driver_id, zone_id, customer_address, customer_phone, delivery_fee, estimated_time } = req.body;

    if (!order_id) {
      return res.status(400).json({ success: false, error: 'order_id is required' });
    }

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(order_id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    const existing = db.prepare('SELECT id FROM delivery_orders WHERE order_id = ?').get(order_id);
    if (existing) {
      return res.status(400).json({ success: false, error: 'Delivery order already exists for this order' });
    }

    db.prepare("UPDATE orders SET type = 'delivery' WHERE id = ?").run(order_id);

    let deliveryFee = delivery_fee || 0;
    if (zone_id) {
      const zone = db.prepare('SELECT * FROM delivery_zones WHERE id = ?').get(zone_id);
      if (zone) {
        deliveryFee = zone.fee;
        db.prepare('UPDATE orders SET total_amount = total_amount + ? WHERE id = ?').run(zone.fee, order_id);
      }
    }

    const result = db.prepare(`
      INSERT INTO delivery_orders (order_id, driver_id, zone_id, customer_address, customer_phone, delivery_fee, estimated_time)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(order_id, driver_id || null, zone_id || null, customer_address || null, customer_phone || null, deliveryFee, estimated_time || 30);

    if (driver_id) {
      db.prepare("UPDATE drivers SET status = 'busy' WHERE id = ?").run(driver_id);
    }

    const delivery = db.prepare(`
      SELECT do.*, o.order_number, o.total_amount,
        d.name as driver_name, dz.name as zone_name
      FROM delivery_orders do
      JOIN orders o ON do.order_id = o.id
      LEFT JOIN drivers d ON do.driver_id = d.id
      LEFT JOIN delivery_zones dz ON do.zone_id = dz.id
      WHERE do.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({ success: true, data: delivery });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/orders/:id/assign', (req, res) => {
  try {
    const db = getDb();
    const delivery = db.prepare('SELECT * FROM delivery_orders WHERE id = ?').get(req.params.id);
    if (!delivery) {
      return res.status(404).json({ success: false, error: 'Delivery order not found' });
    }

    const { driver_id } = req.body;
    if (!driver_id) {
      return res.status(400).json({ success: false, error: 'driver_id is required' });
    }

    const driver = db.prepare("SELECT * FROM drivers WHERE id = ? AND status = 'available'").get(driver_id);
    if (!driver) {
      return res.status(400).json({ success: false, error: 'Driver not available' });
    }

    if (delivery.driver_id) {
      const oldDriver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(delivery.driver_id);
      if (oldDriver) {
        const otherDeliveries = db.prepare("SELECT COUNT(*) as count FROM delivery_orders WHERE driver_id = ? AND id != ? AND status NOT IN ('delivered','cancelled')")
          .get(delivery.driver_id, req.params.id);
        if (otherDeliveries.count === 0) {
          db.prepare("UPDATE drivers SET status = 'available' WHERE id = ?").run(delivery.driver_id);
        }
      }
    }

    db.prepare("UPDATE delivery_orders SET driver_id = ?, status = 'accepted' WHERE id = ?").run(driver_id, req.params.id);
    db.prepare("UPDATE drivers SET status = 'busy' WHERE id = ?").run(driver_id);

    const updated = db.prepare(`
      SELECT do.*, o.order_number, d.name as driver_name, d.phone as driver_phone
      FROM delivery_orders do
      JOIN orders o ON do.order_id = o.id
      LEFT JOIN drivers d ON do.driver_id = d.id
      WHERE do.id = ?
    `).get(req.params.id);

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/orders/:id/status', (req, res) => {
  try {
    const db = getDb();
    const delivery = db.prepare('SELECT * FROM delivery_orders WHERE id = ?').get(req.params.id);
    if (!delivery) {
      return res.status(404).json({ success: false, error: 'Delivery order not found' });
    }

    const { status } = req.body;
    if (!['pending', 'accepted', 'pickedup', 'delivered', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status' });
    }

    if (status === 'accepted') db.prepare("UPDATE delivery_orders SET accepted_at = datetime('now','localtime'), status = 'accepted' WHERE id = ?").run(req.params.id);
    else if (status === 'pickedup') db.prepare("UPDATE delivery_orders SET picked_up_at = datetime('now','localtime'), status = 'pickedup' WHERE id = ?").run(req.params.id);
    else if (status === 'delivered') db.prepare("UPDATE delivery_orders SET delivered_at = datetime('now','localtime'), status = 'delivered' WHERE id = ?").run(req.params.id);
    else db.prepare('UPDATE delivery_orders SET status = ? WHERE id = ?').run(status, req.params.id);

    if (status === 'delivered') {

      if (delivery.driver_id) {
        const otherDeliveries = db.prepare("SELECT COUNT(*) as count FROM delivery_orders WHERE driver_id = ? AND id != ? AND status NOT IN ('delivered','cancelled')")
          .get(delivery.driver_id, req.params.id);
        if (otherDeliveries.count === 0) {
          db.prepare("UPDATE drivers SET status = 'available' WHERE id = ?").run(delivery.driver_id);
        }
      }
    }

    if (status === 'cancelled' && delivery.driver_id) {
      const otherDeliveries = db.prepare("SELECT COUNT(*) as count FROM delivery_orders WHERE driver_id = ? AND id != ? AND status NOT IN ('delivered','cancelled')")
        .get(delivery.driver_id, req.params.id);
      if (otherDeliveries.count === 0) {
        db.prepare("UPDATE drivers SET status = 'available' WHERE id = ?").run(delivery.driver_id);
      }
    }

    const updated = db.prepare(`
      SELECT do.*, o.order_number, d.name as driver_name
      FROM delivery_orders do
      JOIN orders o ON do.order_id = o.id
      LEFT JOIN drivers d ON do.driver_id = d.id
      WHERE do.id = ?
    `).get(req.params.id);

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/orders/:id/tracking', (req, res) => {
  try {
    const db = getDb();
    const order = db.prepare('SELECT do.*, o.created_at as order_time FROM delivery_orders do JOIN orders o ON do.order_id = o.id WHERE do.id = ?').get(req.params.id);
    if (!order) return res.status(404).json({ success: false, error: 'Delivery order not found' });
    res.json({ success: true, data: {
      id: order.id,
      status: order.status,
      order_time: order.order_time,
      accepted_at: order.accepted_at,
      picked_up_at: order.picked_up_at,
      delivered_at: order.delivered_at,
      estimated_time: order.estimated_time
    }});
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/tracking/:id', (req, res) => {
  try {
    const db = getDb();
    const delivery = db.prepare(`
      SELECT do.*, o.order_number, o.total_amount, o.created_at as order_placed_at,
        d.name as driver_name, d.phone as driver_phone, d.vehicle_type, d.plate_number,
        dz.name as zone_name
      FROM delivery_orders do
      JOIN orders o ON do.order_id = o.id
      LEFT JOIN drivers d ON do.driver_id = d.id
      LEFT JOIN delivery_zones dz ON do.zone_id = dz.id
      WHERE do.id = ?
    `).get(req.params.id);

    if (!delivery) {
      return res.status(404).json({ success: false, error: 'Delivery order not found' });
    }

    const statusTimeline = [];
    const stages = [
      { status: 'pending', label: 'Order Placed' },
      { status: 'accepted', label: 'Driver Assigned' },
      { status: 'pickedup', label: 'Picked Up' },
      { status: 'delivered', label: 'Delivered' }
    ];

    for (const stage of stages) {
      const stageIndex = stages.findIndex(s => s.status === stage.status);
      const currentIndex = stages.findIndex(s => s.status === delivery.status);
      statusTimeline.push({
        status: stage.status,
        label: stage.label,
        completed: stageIndex <= currentIndex,
        active: stage.status === delivery.status
      });
    }

    delivery.timeline = statusTimeline;
    delivery.estimated_minutes = delivery.estimated_time || 30;

    res.json({ success: true, data: delivery });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
