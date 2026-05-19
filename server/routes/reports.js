const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/dashboard', (req, res) => {
  try {
    const db = getDb();
    const today = new Date().toISOString().split('T')[0];

    const todaySales = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as total_sales,
        COUNT(*) as total_orders,
        AVG(CASE WHEN status = 'paid' THEN total_amount ELSE NULL END) as avg_ticket
      FROM orders WHERE date(created_at) = ? AND status = 'paid'
    `).get(today);

    const todayOrders = db.prepare(`
      SELECT COUNT(*) as total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'preparing' THEN 1 ELSE 0 END) as preparing,
        SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END) as ready
      FROM orders WHERE date(created_at) = ?
    `).get(today);

    const activeTables = db.prepare("SELECT COUNT(*) as count FROM tables WHERE status = 'occupied'").get().count;
    const totalTables = db.prepare("SELECT COUNT(*) as count FROM tables").get().count;

    const cogs = db.prepare(`
      SELECT COALESCE(SUM(quantity * unit_price), 0) as total_cogs
      FROM inventory_transactions
      WHERE type IN ('out', 'waste') AND date(created_at) = ?
    `).get(today);

    const laborCost = db.prepare(`
      SELECT COALESCE(SUM(net_salary), 0) as total_labor
      FROM payroll WHERE month = CAST(strftime('%m', 'now') AS INTEGER)
        AND year = CAST(strftime('%Y', 'now') AS INTEGER)
    `).get();

    const foodCostPct = todaySales.total_sales > 0 ? (cogs.total_cogs / todaySales.total_sales) * 100 : 0;
    const laborPct = todaySales.total_sales > 0 ? (laborCost.total_labor / todaySales.total_sales) * 100 : 0;

    const lowStock = db.prepare("SELECT COUNT(*) as count FROM inventory_items WHERE current_stock <= min_stock_level AND min_stock_level > 0").get().count;

    const recentOrders = db.prepare(`
      SELECT o.id, o.order_number, o.total_amount, o.status, o.created_at, t.table_number
      FROM orders o LEFT JOIN tables t ON o.table_id = t.id
      WHERE date(o.created_at) = ?
      ORDER BY o.created_at DESC LIMIT 10
    `).all(today);

    const salesByType = db.prepare(`
      SELECT type, COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total
      FROM orders WHERE date(created_at) = ? AND status = 'paid'
      GROUP BY type
    `).all(today);

    const paymentMethods = db.prepare(`
      SELECT p.method, COUNT(*) as count, COALESCE(SUM(p.amount), 0) as total
      FROM payments p JOIN orders o ON p.order_id = o.id
      WHERE date(p.created_at) = ?
      GROUP BY p.method
    `).all(today);

    res.json({
      success: true,
      data: {
        today_sales: todaySales.total_sales,
        today_orders: todaySales.total_orders,
        avg_ticket: todaySales.avg_ticket || 0,
        today_order_status: todayOrders,
        tables: { occupied: activeTables, total: totalTables, available: totalTables - activeTables },
        cogs: cogs.total_cogs,
        food_cost_pct: foodCostPct.toFixed(2),
        labor_cost_pct: laborPct.toFixed(2),
        low_stock_items: lowStock,
        recent_orders: recentOrders,
        sales_by_type: salesByType,
        payment_methods: paymentMethods
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/sales/daily', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({ success: false, error: 'start_date and end_date are required' });
    }

    const sales = db.prepare(`
      SELECT date(created_at) as date,
        COUNT(*) as orders_count,
        COALESCE(SUM(total_amount), 0) as total_sales,
        COALESCE(AVG(total_amount), 0) as avg_sale,
        COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN total_amount ELSE 0 END), 0) as cash_sales,
        COALESCE(SUM(CASE WHEN payment_method = 'card' THEN total_amount ELSE 0 END), 0) as card_sales,
        COUNT(CASE WHEN payment_method = 'cash' THEN 1 END) as cash_count,
        COUNT(CASE WHEN payment_method = 'card' THEN 1 END) as card_count
      FROM orders
      WHERE date(created_at) BETWEEN ? AND ? AND status = 'paid'
      GROUP BY date(created_at)
      ORDER BY date
    `).all(start_date, end_date);

    const summary = {
      total_sales: sales.reduce((s, r) => s + r.total_sales, 0),
      total_orders: sales.reduce((s, r) => s + r.orders_count, 0),
      avg_daily_sales: sales.length > 0 ? sales.reduce((s, r) => s + r.total_sales, 0) / sales.length : 0,
      avg_order_value: sales.reduce((s, r) => s + r.orders_count, 0) > 0
        ? sales.reduce((s, r) => s + r.total_sales, 0) / sales.reduce((s, r) => s + r.orders_count, 0) : 0
    };

    res.json({ success: true, data: { summary, daily: sales } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/sales/monthly', (req, res) => {
  try {
    const db = getDb();
    const year = req.query.year || new Date().getFullYear();

    const sales = db.prepare(`
      SELECT CAST(strftime('%m', created_at) AS INTEGER) as month,
        COUNT(*) as orders_count,
        COALESCE(SUM(total_amount), 0) as total_sales,
        COALESCE(AVG(total_amount), 0) as avg_sale
      FROM orders
      WHERE strftime('%Y', created_at) = ? AND status = 'paid'
      GROUP BY strftime('%m', created_at)
      ORDER BY month
    `).all(String(year));

    const total = sales.reduce((s, r) => s + r.total_sales, 0);

    res.json({
      success: true,
      data: {
        year: parseInt(year),
        total_sales: total,
        total_orders: sales.reduce((s, r) => s + r.orders_count, 0),
        months: sales
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/sales/by-item', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date, limit } = req.query;

    let dateFilter = '';
    const params = [];
    if (start_date && end_date) {
      dateFilter = ' AND date(o.created_at) BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }

    const bestSellers = db.prepare(`
      SELECT r.id, r.name, r.category,
        SUM(oi.quantity) as total_quantity,
        SUM(oi.subtotal) as total_revenue,
        COUNT(DISTINCT oi.order_id) as order_count
      FROM order_items oi
      JOIN recipes r ON oi.recipe_id = r.id
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'paid'${dateFilter}
      GROUP BY r.id, r.name
      ORDER BY total_quantity DESC
      LIMIT ?
    `).all(...params, parseInt(limit) || 20);

    const worstSellers = db.prepare(`
      SELECT r.id, r.name, r.category,
        SUM(oi.quantity) as total_quantity,
        SUM(oi.subtotal) as total_revenue,
        COUNT(DISTINCT oi.order_id) as order_count
      FROM order_items oi
      JOIN recipes r ON oi.recipe_id = r.id
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'paid'${dateFilter}
      GROUP BY r.id, r.name
      HAVING total_quantity > 0
      ORDER BY total_quantity ASC
      LIMIT ?
    `).all(...params, parseInt(limit) || 10);

    res.json({
      success: true,
      data: {
        best_sellers: bestSellers,
        worst_sellers: worstSellers,
        total_items_sold: bestSellers.reduce((s, i) => s + i.total_quantity, 0),
        total_revenue: bestSellers.reduce((s, i) => s + i.total_revenue, 0)
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/sales/by-channel', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;

    let dateFilter = '';
    const params = [];
    if (start_date && end_date) {
      dateFilter = ' AND date(o.created_at) BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }

    const channels = db.prepare(`
      SELECT o.type as channel,
        COUNT(*) as order_count,
        COALESCE(SUM(o.total_amount), 0) as total_sales,
        COALESCE(AVG(o.total_amount), 0) as avg_sale,
        COUNT(*) * 100.0 / (SELECT COUNT(*) FROM orders WHERE status = 'paid'${dateFilter}) as percentage
      FROM orders o
      WHERE o.status = 'paid'${dateFilter}
      GROUP BY o.type
      ORDER BY total_sales DESC
    `).all(...params);

    res.json({ success: true, data: channels });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/sales/peak-hours', (req, res) => {
  try {
    const db = getDb();
    const { date } = req.query;
    const targetDate = date || new Date().toISOString().split('T')[0];

    const hourlySales = db.prepare(`
      SELECT CAST(strftime('%H', created_at) AS INTEGER) as hour,
        COUNT(*) as order_count,
        COALESCE(SUM(total_amount), 0) as total_sales,
        COALESCE(AVG(total_amount), 0) as avg_sale
      FROM orders
      WHERE date(created_at) = ? AND status = 'paid'
      GROUP BY hour
      ORDER BY hour
    `).all(targetDate);

    const peakHour = hourlySales.reduce((max, h) => h.total_sales > (max ? max.total_sales : -1) ? h : max, null);

    res.json({
      success: true,
      data: {
        date: targetDate,
        hourly: hourlySales,
        peak_hour: peakHour ? `${peakHour.hour}:00 - ${peakHour.hour + 1}:00` : null,
        total_orders: hourlySales.reduce((s, h) => s + h.order_count, 0),
        total_sales: hourlySales.reduce((s, h) => s + h.total_sales, 0)
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/cogs', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({ success: false, error: 'start_date and end_date are required' });
    }

    const cogsData = db.prepare(`
      SELECT date(created_at) as date,
        COALESCE(SUM(CASE WHEN type = 'out' THEN quantity * unit_price ELSE 0 END), 0) as usage_cost,
        COALESCE(SUM(CASE WHEN type = 'waste' THEN quantity * unit_price ELSE 0 END), 0) as waste_cost,
        COALESCE(SUM(quantity * unit_price), 0) as total_cogs
      FROM inventory_transactions
      WHERE type IN ('out', 'waste') AND date(created_at) BETWEEN ? AND ?
      GROUP BY date(created_at)
      ORDER BY date
    `).all(start_date, end_date);

    const byCategory = db.prepare(`
      SELECT ii.category,
        COALESCE(SUM(it.quantity * it.unit_price), 0) as total,
        COUNT(*) as transactions
      FROM inventory_transactions it
      JOIN inventory_items ii ON it.item_id = ii.id
      WHERE it.type IN ('out', 'waste') AND date(it.created_at) BETWEEN ? AND ?
      GROUP BY ii.category
      ORDER BY total DESC
    `).all(start_date, end_date);

    const totalCogs = cogsData.reduce((s, d) => s + d.total_cogs, 0);

    const salesInPeriod = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as total FROM orders
      WHERE date(created_at) BETWEEN ? AND ? AND status = 'paid'
    `).get(start_date, end_date);

    res.json({
      success: true,
      data: {
        start_date,
        end_date,
        total_cogs: totalCogs,
        total_sales: salesInPeriod.total,
        cogs_percentage: salesInPeriod.total > 0 ? (totalCogs / salesInPeriod.total) * 100 : 0,
        daily: cogsData,
        by_category: byCategory
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/waste', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;

    let query = `
      SELECT wr.*, ii.name as item_name, ii.category,
        (wr.cost * 100.0 / NULLIF((SELECT COALESCE(SUM(quantity * unit_price), 0) FROM inventory_transactions WHERE type = 'out' AND date(created_at) BETWEEN ? AND ?), 0)) as waste_percentage
      FROM waste_records wr
      LEFT JOIN inventory_items ii ON wr.item_id = ii.id
      WHERE 1=1
    `;
    const params = [start_date || '2000-01-01', end_date || '2099-12-31'];

    if (start_date) { query += ' AND date(wr.recorded_at) >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND date(wr.recorded_at) <= ?'; params.push(end_date); }

    query += ' ORDER BY wr.cost DESC';

    const wasteData = db.prepare(query).all(...params);

    const summary = db.prepare(`
      SELECT COALESCE(SUM(cost), 0) as total_waste_cost,
        COUNT(*) as waste_events,
        COALESCE(SUM(quantity), 0) as total_waste_quantity,
        COALESCE(SUM(CASE WHEN reason = 'spoilage' THEN cost ELSE 0 END), 0) as spoilage_cost,
        COALESCE(SUM(CASE WHEN reason = 'overproduction' THEN cost ELSE 0 END), 0) as overproduction_cost,
        COALESCE(SUM(CASE WHEN reason = 'trimmings' THEN cost ELSE 0 END), 0) as trimmings_cost
      FROM waste_records
      WHERE date(recorded_at) BETWEEN ? AND ?
    `).all(start_date || '2000-01-01', end_date || '2099-12-31');

    const byReason = db.prepare(`
      SELECT reason, COALESCE(SUM(cost), 0) as total, COUNT(*) as count
      FROM waste_records
      WHERE date(recorded_at) BETWEEN ? AND ?
      GROUP BY reason
      ORDER BY total DESC
    `).all(start_date || '2000-01-01', end_date || '2099-12-31');

    res.json({
      success: true,
      data: {
        summary: summary[0] || { total_waste_cost: 0, waste_events: 0 },
        by_reason: byReason,
        records: wasteData
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/variance', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;
    if (!start_date || !end_date) return res.status(400).json({ success: false, error: 'start_date and end_date required' });
    const variances = db.prepare(`
      SELECT ii.id, ii.name,
        COALESCE(SUM(ri.quantity * oi.quantity), 0) as theoretical_usage,
        COALESCE((SELECT SUM(it.quantity) FROM inventory_transactions it WHERE it.item_id = ii.id AND it.type = 'out' AND date(it.created_at) BETWEEN ? AND ?), 0) as actual_usage,
        COALESCE(SUM(ri.quantity * oi.quantity), 0) - COALESCE((SELECT SUM(it.quantity) FROM inventory_transactions it WHERE it.item_id = ii.id AND it.type = 'out' AND date(it.created_at) BETWEEN ? AND ?), 0) as variance
      FROM inventory_items ii
      LEFT JOIN recipe_ingredients ri ON ri.item_id = ii.id
      LEFT JOIN order_items oi ON oi.recipe_id = ri.recipe_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.status = 'paid' AND date(o.created_at) BETWEEN ? AND ?
      GROUP BY ii.id
      HAVING ABS(variance) > 0
      ORDER BY ABS(variance) DESC
    `).all(start_date, end_date, start_date, end_date, start_date, end_date);
    res.json({ success: true, data: variances });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/prime-cost', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;

    const today = start_date || new Date().toISOString().split('T')[0];
    const todayEnd = end_date || today;

    const foodCost = db.prepare(`
      SELECT COALESCE(SUM(quantity * unit_price), 0) as total
      FROM inventory_transactions
      WHERE type IN ('out', 'waste') AND date(created_at) BETWEEN ? AND ?
    `).get(today, todayEnd);

    const laborCost = db.prepare(`
      SELECT COALESCE(SUM(net_salary), 0) as total
      FROM payroll
      WHERE month BETWEEN CAST(strftime('%m', ?) AS INTEGER) AND CAST(strftime('%m', ?) AS INTEGER)
        AND year BETWEEN CAST(strftime('%Y', ?) AS INTEGER) AND CAST(strftime('%Y', ?) AS INTEGER)
    `).get(today, todayEnd, today, todayEnd);

    const sales = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as total FROM orders
      WHERE date(created_at) BETWEEN ? AND ? AND status = 'paid'
    `).get(today, todayEnd);

    const primeCost = foodCost.total + laborCost.total;
    const primeCostPct = sales.total > 0 ? (primeCost / sales.total) * 100 : 0;

    res.json({
      success: true,
      data: {
        period: { start: today, end: todayEnd },
        food_cost: foodCost.total,
        labor_cost: laborCost.total,
        total_prime_cost: primeCost,
        total_sales: sales.total,
        prime_cost_percentage: primeCostPct.toFixed(2),
        breakdown: [
          { name: 'Food Cost', amount: foodCost.total, percentage: sales.total > 0 ? (foodCost.total / sales.total) * 100 : 0 },
          { name: 'Labor Cost', amount: laborCost.total, percentage: sales.total > 0 ? (laborCost.total / sales.total) * 100 : 0 },
          { name: 'Prime Cost', amount: primeCost, percentage: primeCostPct }
        ]
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/employee-performance', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({ success: false, error: 'start_date and end_date are required' });
    }

    const performance = db.prepare(`
      SELECT e.id, e.name, e.position, e.department,
        COUNT(DISTINCT o.id) as orders_handled,
        COALESCE(SUM(o.total_amount), 0) as sales_generated,
        COALESCE(AVG(o.total_amount), 0) as avg_order_value,
        COUNT(DISTINCT CASE WHEN o.status = 'paid' THEN o.id END) as completed_orders
      FROM employees e
      LEFT JOIN orders o ON o.created_by = e.name AND date(o.created_at) BETWEEN ? AND ?
      WHERE e.status = 'active'
      GROUP BY e.id
      ORDER BY sales_generated DESC
    `).all(start_date, end_date);

    const totals = {
      total_sales: performance.reduce((s, e) => s + e.sales_generated, 0),
      total_orders: performance.reduce((s, e) => s + e.orders_handled, 0),
      total_employees: performance.length
    };

    res.json({ success: true, data: { summary: totals, employees: performance } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/menu-mix', (req, res) => {
  try {
    const db = getDb();
    const items = db.prepare(`
      SELECT r.id, r.name, r.selling_price, r.cost_price, r.food_cost_pct,
        COUNT(oi.id) as total_orders,
        SUM(oi.subtotal) as total_revenue,
        (r.selling_price - r.cost_price) / r.selling_price * 100 as profit_margin_pct,
        CASE
          WHEN COUNT(oi.id) >= (SELECT AVG(cnt) FROM (SELECT COUNT(*) as cnt FROM order_items GROUP BY recipe_id)) AND (r.selling_price - r.cost_price) / r.selling_price * 100 >= 50 THEN 'Star'
          WHEN COUNT(oi.id) >= (SELECT AVG(cnt) FROM (SELECT COUNT(*) as cnt FROM order_items GROUP BY recipe_id)) AND (r.selling_price - r.cost_price) / r.selling_price * 100 < 50 THEN 'Plowhorse'
          WHEN COUNT(oi.id) < (SELECT AVG(cnt) FROM (SELECT COUNT(*) as cnt FROM order_items GROUP BY recipe_id)) AND (r.selling_price - r.cost_price) / r.selling_price * 100 >= 50 THEN 'Puzzle'
          ELSE 'Dog'
        END as category
      FROM recipes r
      LEFT JOIN order_items oi ON oi.recipe_id = r.id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.status = 'paid'
      GROUP BY r.id
      ORDER BY total_orders DESC
    `).all();
    res.json({ success: true, data: items });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/export', (req, res) => {
  try {
    const db = getDb();
    const { type, format, start_date, end_date } = req.query;
    let html = '<html dir="rtl"><head><meta charset="UTF-8"><style>table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:8px;text-align:right}th{background:#f5f5f5}</style></head><body>';
    html += '<h1>تقرير ' + type + '</h1><p>من: ' + start_date + ' إلى: ' + end_date + '</p>';
    if (type === 'sales') {
      const data = db.prepare(`SELECT date(created_at) as day, COUNT(*) as orders, SUM(total_amount) as total FROM orders WHERE status='paid' AND date(created_at) BETWEEN ? AND ? GROUP BY date(created_at)`).all(start_date, end_date);
      html += '<table><tr><th>التاريخ</th><th>عدد الطلبات</th><th>الإجمالي</th></tr>';
      for (const r of data) html += `<tr><td>${r.day}</td><td>${r.orders}</td><td>${r.total}</td></tr>`;
      html += '</table>';
    } else if (type === 'payroll') {
      const data = db.prepare(`SELECT e.name, p.net_salary, p.cnas_amount, p.irg_amount, p.employer_cnas FROM payroll p JOIN employees e ON p.employee_id=e.id WHERE p.month=? AND p.year=?`).all(req.query.month, req.query.year);
      html += '<table><tr><th>الموظف</th><th>الصافي</th><th>CNAS</th><th>IRG</th><th>CNAS صاحب العمل</th></tr>';
      for (const r of data) html += `<tr><td>${r.name}</td><td>${r.net_salary}</td><td>${r.cnas_amount}</td><td>${r.irg_amount}</td><td>${r.employer_cnas}</td></tr>`;
      html += '</table>';
    }
    html += '</body></html>';
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/multi-branch', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;

    let dateFilter = '';
    const params = [];
    if (start_date && end_date) {
      dateFilter = ' AND date(o.created_at) BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }

    const branchData = db.prepare(`
      SELECT
        'Main Branch' as branch_name,
        COUNT(DISTINCT o.id) as total_orders,
        COALESCE(SUM(o.total_amount), 0) as total_sales,
        COALESCE(AVG(o.total_amount), 0) as avg_ticket,
        COUNT(DISTINCT CASE WHEN date(o.created_at) = date('now') THEN o.id END) as today_orders,
        COALESCE(SUM(CASE WHEN date(o.created_at) = date('now') THEN o.total_amount ELSE 0 END), 0) as today_sales,
        (SELECT COUNT(*) FROM employees WHERE status = 'active') as active_employees,
        (SELECT COUNT(*) FROM tables WHERE status = 'occupied') as occupied_tables,
        (SELECT COUNT(*) FROM tables) as total_tables
      FROM orders o
      WHERE o.status = 'paid'${dateFilter}
    `).all(...params);

    res.json({ success: true, data: branchData });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
