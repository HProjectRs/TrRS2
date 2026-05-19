const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, '..', 'restaurant.db');
let db;

function createCompatLayer(sqlDb) {
  let saveTimeout;
  const saveToDisk = () => {
    try {
      const data = sqlDb.export();
      fs.writeFileSync(dbPath, Buffer.from(data));
    } catch (e) { console.error('DB save error:', e.message); }
  };
  const scheduleSave = () => {
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(saveToDisk, 500);
  };
  return {
    prepare(sql) {
      const raw = sqlDb.prepare(sql);
      const toArray = (args) => {
        if (args.length === 0) return null;
        if (args.length === 1) {
          const v = args[0];
          return Array.isArray(v) ? v : [v];
        }
        return Array.from(args);
      };
      return {
        all(...params) {
          const arr = toArray(params);
          if (arr) raw.bind(arr);
          const rows = [];
          while (raw.step()) rows.push(raw.getAsObject());
          raw.free();
          return rows;
        },
        get(...params) {
          const arr = toArray(params);
          if (arr) raw.bind(arr);
          let row;
          if (raw.step()) row = raw.getAsObject();
          raw.free();
          return row;
        },
        run(...params) {
          const arr = toArray(params);
          if (arr) raw.bind(arr);
          raw.step();
          raw.free();
          const lastId = sqlDb.exec("SELECT last_insert_rowid() as id");
          const changes = sqlDb.getRowsModified();
          if (changes > 0) scheduleSave();
          return { changes, lastInsertRowid: lastId[0]?.values[0]?.[0] || 0 };
        },
        raw
      };
    },
    exec(sql) { const r = sqlDb.exec(sql); scheduleSave(); return r; },
    run(sql, ...params) {
      const arr = params.length === 0 ? null : (Array.isArray(params[0]) ? params[0] : params);
      if (arr) {
        const stmt = sqlDb.prepare(sql);
        stmt.bind(arr);
        stmt.step();
        stmt.free();
      } else {
        sqlDb.run(sql);
      }
      const changes = sqlDb.getRowsModified();
      if (changes > 0) scheduleSave();
      return { changes };
    },
    export() { return sqlDb.export(); },
    _forceSave: saveToDisk
  };
}

async function initDb() {
  const SQL = await initSqlJs();
  
  let sqlDb;
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    sqlDb = new SQL.Database(buffer);
  } else {
    sqlDb = new SQL.Database();
  }

  sqlDb.run("PRAGMA foreign_keys = ON");

  sqlDb.run(`
    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, phone TEXT, position TEXT, department TEXT,
      hire_date TEXT, base_salary REAL DEFAULT 0, bank_account TEXT,
      status TEXT DEFAULT 'active' CHECK(status IN ('active','inactive')),
      permissions TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL, date TEXT NOT NULL,
      clock_in TEXT, clock_out TEXT, shift_type TEXT,
      status TEXT DEFAULT 'present', notes TEXT,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL, start_date TEXT NOT NULL, end_date TEXT NOT NULL,
      type TEXT CHECK(type IN ('annual','sick','emergency')),
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
      notes TEXT,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS payroll (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL, month INTEGER NOT NULL, year INTEGER NOT NULL,
      base_salary REAL DEFAULT 0, bonuses TEXT DEFAULT '[]', deductions TEXT DEFAULT '[]',
      overtime_hours REAL DEFAULT 0, overtime_amount REAL DEFAULT 0,
      cnas_amount REAL DEFAULT 0, irg_amount REAL DEFAULT 0,
      net_salary REAL DEFAULT 0, paid INTEGER DEFAULT 0, paid_date TEXT,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS salary_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL, month INTEGER NOT NULL, year INTEGER NOT NULL,
      total_gross REAL DEFAULT 0, total_deductions REAL DEFAULT 0,
      net_salary REAL DEFAULT 0, employer_cnas REAL DEFAULT 0,
      paid_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL, contact_name TEXT, phone TEXT, email TEXT,
      address TEXT, commercial_registry TEXT, payment_terms TEXT,
      rating REAL DEFAULT 0, notes TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER NOT NULL, po_number TEXT UNIQUE NOT NULL,
      status TEXT DEFAULT 'draft' CHECK(status IN ('draft','sent','received','partial','cancelled')),
      total_amount REAL DEFAULT 0, notes TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')), received_at TEXT,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS purchase_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      po_id INTEGER NOT NULL, item_id INTEGER,
      quantity_ordered REAL DEFAULT 0, quantity_received REAL DEFAULT 0, unit_price REAL DEFAULT 0,
      FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS inventory_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, category TEXT,
      unit TEXT CHECK(unit IN ('kg','liter','piece','box','bag','bottle','can','pack')),
      barcode TEXT, min_stock_level REAL DEFAULT 0, current_stock REAL DEFAULT 0,
      unit_cost REAL DEFAULT 0, supplier_id INTEGER, expiry_date TEXT,
      batch_number TEXT, storage_location TEXT,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS inventory_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL, type TEXT CHECK(type IN ('in','out','waste','transfer')),
      quantity REAL NOT NULL, unit_price REAL DEFAULT 0,
      reference TEXT, reference_id INTEGER, notes TEXT, created_by TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS waste_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL, quantity REAL NOT NULL, reason TEXT,
      cost REAL DEFAULT 0, responsible TEXT, notes TEXT,
      recorded_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS stock_counts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL, expected_qty REAL DEFAULT 0, actual_qty REAL DEFAULT 0,
      variance REAL DEFAULT 0, counted_by TEXT,
      counted_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, category TEXT, selling_price REAL DEFAULT 0,
      cost_price REAL DEFAULT 0, food_cost_pct REAL DEFAULT 0,
      status TEXT DEFAULT 'active' CHECK(status IN ('active','inactive')), notes TEXT
    );
    CREATE TABLE IF NOT EXISTS recipe_ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL, item_id INTEGER, quantity REAL DEFAULT 0,
      unit TEXT, waste_percent REAL DEFAULT 0, sub_recipe_id INTEGER,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
      FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE SET NULL,
      FOREIGN KEY (sub_recipe_id) REFERENCES sub_recipes(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS sub_recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
      yield_qty REAL DEFAULT 1, unit TEXT
    );
    CREATE TABLE IF NOT EXISTS sub_recipe_ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sub_recipe_id INTEGER NOT NULL, item_id INTEGER, quantity REAL DEFAULT 0, unit TEXT,
      FOREIGN KEY (sub_recipe_id) REFERENCES sub_recipes(id) ON DELETE CASCADE,
      FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_number INTEGER NOT NULL UNIQUE, capacity INTEGER DEFAULT 4,
      area TEXT DEFAULT 'indoor' CHECK(area IN ('indoor','outdoor','vip')),
      status TEXT DEFAULT 'free' CHECK(status IN ('free','occupied','reserved','maintenance')),
      x_pos REAL DEFAULT 0, y_pos REAL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_id INTEGER, customer_name TEXT NOT NULL, phone TEXT,
      guest_count INTEGER DEFAULT 1, reservation_date TEXT NOT NULL,
      reservation_time TEXT NOT NULL,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','confirmed','seated','cancelled')),
      notes TEXT,
      FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS waitlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL, phone TEXT, guest_count INTEGER DEFAULT 1,
      requested_at TEXT DEFAULT (datetime('now','localtime')),
      notified INTEGER DEFAULT 0,
      status TEXT DEFAULT 'waiting' CHECK(status IN ('waiting','notified','seated','cancelled'))
    );
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, phone TEXT, email TEXT, birthday TEXT,
      first_visit TEXT DEFAULT (datetime('now','localtime')),
      total_visits INTEGER DEFAULT 0, total_spent REAL DEFAULT 0,
      loyalty_points INTEGER DEFAULT 0,
      loyalty_tier TEXT DEFAULT 'bronze' CHECK(loyalty_tier IN ('bronze','silver','gold','platinum')),
      preferences TEXT, allergies TEXT, notes TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS loyalty_tiers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE, min_points INTEGER DEFAULT 0,
      max_points INTEGER DEFAULT 999999, discount_percent REAL DEFAULT 0, benefits TEXT
    );
    CREATE TABLE IF NOT EXISTS loyalty_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL, points INTEGER NOT NULL,
      type TEXT CHECK(type IN ('earn','redeem')),
      reference_type TEXT, reference_id INTEGER, description TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS marketing_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, type TEXT CHECK(type IN ('sms','whatsapp','email')),
      target_tier TEXT, message TEXT, sent_count INTEGER DEFAULT 0,
      sent_at TEXT, status TEXT DEFAULT 'draft'
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL, table_id INTEGER, customer_id INTEGER,
      type TEXT DEFAULT 'dinein' CHECK(type IN ('dinein','takeaway','delivery')),
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','preparing','ready','served','paid','cancelled')),
      total_amount REAL DEFAULT 0, discount_amount REAL DEFAULT 0, discount_type TEXT,
      payment_method TEXT, payment_status TEXT DEFAULT 'pending',
      notes TEXT, created_by TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')), paid_at TEXT,
      FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE SET NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL, recipe_id INTEGER, quantity INTEGER DEFAULT 1,
      unit_price REAL DEFAULT 0, subtotal REAL DEFAULT 0, notes TEXT, modifier TEXT,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL, amount REAL NOT NULL,
      method TEXT CHECK(method IN ('cash','card','mixed','credit','qr')),
      reference_number TEXT, card_last4 TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS invoice_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      action TEXT CHECK(action IN ('create','cancel','refund')),
      reason TEXT, cancelled_by TEXT,
      cancelled_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER, name_ar TEXT, name_en TEXT, category TEXT,
      price REAL DEFAULT 0, status TEXT DEFAULT 'active',
      available_qty INTEGER DEFAULT 0, image TEXT,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS delivery_zones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, fee REAL DEFAULT 0, min_order_amount REAL DEFAULT 0,
      estimated_time INTEGER DEFAULT 30, status TEXT DEFAULT 'active'
    );
    CREATE TABLE IF NOT EXISTS delivery_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL, driver_id INTEGER, zone_id INTEGER,
      customer_address TEXT, customer_phone TEXT, delivery_fee REAL DEFAULT 0,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','accepted','pickedup','delivered','cancelled')),
      estimated_time INTEGER DEFAULT 30, delivered_at TEXT,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL,
      FOREIGN KEY (zone_id) REFERENCES delivery_zones(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS drivers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, phone TEXT, vehicle_type TEXT, plate_number TEXT,
      status TEXT DEFAULT 'available' CHECK(status IN ('available','busy','offline')),
      salary_type TEXT DEFAULT 'fixed' CHECK(salary_type IN ('fixed','per_delivery','commission')),
      salary_amount REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS accounts_chart (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL, name_ar TEXT NOT NULL,
      type TEXT CHECK(type IN ('asset','liability','equity','revenue','expense')),
      parent_id INTEGER, balance REAL DEFAULT 0,
      FOREIGN KEY (parent_id) REFERENCES accounts_chart(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS journal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_number TEXT UNIQUE NOT NULL, date TEXT NOT NULL, description TEXT,
      reference_type TEXT, reference_id INTEGER,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS journal_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id INTEGER NOT NULL, account_id INTEGER NOT NULL,
      debit REAL DEFAULT 0, credit REAL DEFAULT 0, notes TEXT,
      FOREIGN KEY (entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE,
      FOREIGN KEY (account_id) REFERENCES accounts_chart(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS cash_register (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL, expected_cash REAL DEFAULT 0, actual_cash REAL DEFAULT 0,
      variance REAL DEFAULT 0, opened_by TEXT, closed_by TEXT,
      opened_at TEXT, closed_at TEXT,
      status TEXT DEFAULT 'open' CHECK(status IN ('open','closed')), notes TEXT
    );
    CREATE TABLE IF NOT EXISTS daily_summaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT UNIQUE NOT NULL, total_sales REAL DEFAULT 0, total_cogs REAL DEFAULT 0,
      total_labor REAL DEFAULT 0, total_expenses REAL DEFAULT 0,
      net_profit REAL DEFAULT 0, cash_balance REAL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS tax_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      period TEXT NOT NULL, type TEXT, taxable_amount REAL DEFAULT 0,
      tax_amount REAL DEFAULT 0, status TEXT DEFAULT 'pending',
      filed_at TEXT, notes TEXT
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
      role TEXT CHECK(role IN ('admin','manager','cashier','viewer')) DEFAULT 'cashier',
      employee_id INTEGER, active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER, action TEXT NOT NULL, table_name TEXT,
      record_id INTEGER, old_value TEXT, new_value TEXT,
      ip_address TEXT, timestamp TEXT DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS salary_advances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL, amount REAL NOT NULL, date TEXT NOT NULL,
      reason TEXT, repaid INTEGER DEFAULT 0, repaid_date TEXT,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS inventory_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL, quantity REAL NOT NULL, remaining REAL NOT NULL,
      unit_cost REAL NOT NULL, received_date TEXT NOT NULL, expiry_date TEXT,
      po_id INTEGER, supplier_id INTEGER,
      FOREIGN KEY (item_id) REFERENCES inventory_items(id),
      FOREIGN KEY (po_id) REFERENCES purchase_orders(id)
    );
    CREATE TABLE IF NOT EXISTS void_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL, user_id INTEGER, reason TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (order_id) REFERENCES orders(id)
    );
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL, value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL, size INTEGER, created_at TEXT DEFAULT (datetime('now','localtime'))
    );
  `);

  db = createCompatLayer(sqlDb);

  try { db.run(`ALTER TABLE payroll ADD COLUMN bonus_experience REAL DEFAULT 0`); } catch(e) {}
  try { db.run(`ALTER TABLE payroll ADD COLUMN bonus_position REAL DEFAULT 0`); } catch(e) {}
  try { db.run(`ALTER TABLE payroll ADD COLUMN bonus_transport REAL DEFAULT 0`); } catch(e) {}
  try { db.run(`ALTER TABLE payroll ADD COLUMN bonus_housing REAL DEFAULT 0`); } catch(e) {}
  try { db.run(`ALTER TABLE payroll ADD COLUMN bonus_performance REAL DEFAULT 0`); } catch(e) {}
  try { db.run(`ALTER TABLE payroll ADD COLUMN bonus_night_shift REAL DEFAULT 0`); } catch(e) {}
  try { db.run(`ALTER TABLE payroll ADD COLUMN absence_deduction REAL DEFAULT 0`); } catch(e) {}
  try { db.run(`ALTER TABLE payroll ADD COLUMN advance_deduction REAL DEFAULT 0`); } catch(e) {}
  try { db.run(`ALTER TABLE payroll ADD COLUMN employer_cnas REAL DEFAULT 0`); } catch(e) {}
  try { db.run(`ALTER TABLE employees ADD COLUMN annual_leave_balance INTEGER DEFAULT 15`); } catch(e) {}
  try { db.run(`ALTER TABLE delivery_orders ADD COLUMN accepted_at TEXT`); } catch(e) {}
  try { db.run(`ALTER TABLE delivery_orders ADD COLUMN picked_up_at TEXT`); } catch(e) {}
  try { db.run(`ALTER TABLE tables ADD COLUMN occupied_since TEXT`); } catch(e) {}
  try { db.run(`ALTER TABLE customers ADD COLUMN date_of_birth TEXT`); } catch(e) {}
  try { db.run(`INSERT INTO settings (key, value) SELECT 'tax_rate', '0' WHERE NOT EXISTS(SELECT 1 FROM settings WHERE key='tax_rate')`); } catch(e) {}
  try { db.run(`INSERT INTO settings (key, value) SELECT 'default_min_stock', '10' WHERE NOT EXISTS(SELECT 1 FROM settings WHERE key='default_min_stock')`); } catch(e) {}
  try { db.run(`INSERT INTO settings (key, value) SELECT 'low_stock_threshold', '10' WHERE NOT EXISTS(SELECT 1 FROM settings WHERE key='low_stock_threshold')`); } catch(e) {}
  try { db.run(`INSERT INTO settings (key, value) SELECT 'expiry_alert_days', '7' WHERE NOT EXISTS(SELECT 1 FROM settings WHERE key='expiry_alert_days')`); } catch(e) {}
  try { db.run(`INSERT INTO settings (key, value) SELECT 'restaurant_name', 'مطعمي' WHERE NOT EXISTS(SELECT 1 FROM settings WHERE key='restaurant_name')`); } catch(e) {}
  try { db.run(`INSERT INTO settings (key, value) SELECT 'currency', 'DZD' WHERE NOT EXISTS(SELECT 1 FROM settings WHERE key='currency')`); } catch(e) {}
  try { db.run(`INSERT INTO settings (key, value) SELECT 'receipt_footer', 'شكراً لزيارتكم' WHERE NOT EXISTS(SELECT 1 FROM settings WHERE key='receipt_footer')`); } catch(e) {}
  try { db.run(`INSERT INTO settings (key, value) SELECT 'tax_registration', '' WHERE NOT EXISTS(SELECT 1 FROM settings WHERE key='tax_registration')`); } catch(e) {}

  process.on('SIGINT', () => { db._forceSave(); process.exit(0); });
  process.on('SIGTERM', () => { db._forceSave(); process.exit(0); });

  console.log('Database initialized successfully');
  return db;
}

function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDb() first.');
  return db;
}

module.exports = { initDb, getDb };
