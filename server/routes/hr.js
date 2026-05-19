const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

function calculateIRG(annualGross) {
  if (annualGross <= 120000) return 0;
  if (annualGross <= 360000) return (annualGross - 120000) * 0.20;
  if (annualGross <= 1200000) return 48000 + (annualGross - 360000) * 0.30;
  return 300000 + (annualGross - 1200000) * 0.35;
}

router.get('/employees', (req, res) => {
  try {
    const db = getDb();
    const { status, department, search } = req.query;

    let query = 'SELECT * FROM employees WHERE 1=1';
    const params = [];

    if (status) { query += ' AND status = ?'; params.push(status); }
    if (department) { query += ' AND department = ?'; params.push(department); }
    if (search) { query += ' AND (name LIKE ? OR phone LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

    query += ' ORDER BY name';

    const employees = db.prepare(query).all(...params);

    for (const emp of employees) {
      const attendanceCount = db.prepare("SELECT COUNT(*) as count FROM attendance WHERE employee_id = ? AND strftime('%Y-%m', date) = strftime('%Y-%m', 'now')").get(emp.id);
      emp.monthly_attendance = attendanceCount.count;
    }

    res.json({ success: true, data: employees });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/employees', (req, res) => {
  try {
    const db = getDb();
    const { name, phone, position, department, hire_date, base_salary, bank_account, permissions } = req.body;

    const result = db.prepare(`
      INSERT INTO employees (name, phone, position, department, hire_date, base_salary, bank_account, permissions)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(name, phone || null, position || null, department || null, hire_date || null, base_salary || 0, bank_account || null, JSON.stringify(permissions || {}));

    const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: employee });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/employees/:id', (req, res) => {
  try {
    const db = getDb();
    const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, error: 'Employee not found' });
    }

    const recentAttendance = db.prepare("SELECT * FROM attendance WHERE employee_id = ? ORDER BY date DESC LIMIT 30").all(req.params.id);
    const recentPayroll = db.prepare("SELECT * FROM payroll WHERE employee_id = ? ORDER BY year DESC, month DESC LIMIT 6").all(req.params.id);
    const pendingLeaves = db.prepare("SELECT * FROM leave_requests WHERE employee_id = ? AND status = 'pending' ORDER BY start_date DESC").all(req.params.id);

    employee.attendance = recentAttendance;
    employee.payroll = recentPayroll;
    employee.pending_leaves = pendingLeaves;

    res.json({ success: true, data: employee });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/employees/:id', (req, res) => {
  try {
    const db = getDb();
    const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
    if (!emp) {
      return res.status(404).json({ success: false, error: 'Employee not found' });
    }

    const { name, phone, position, department, hire_date, base_salary, bank_account, status, permissions } = req.body;

    db.prepare(`
      UPDATE employees SET name = ?, phone = ?, position = ?, department = ?, hire_date = ?,
        base_salary = ?, bank_account = ?, status = ?, permissions = ?
      WHERE id = ?
    `).run(
      name || emp.name, phone !== undefined ? phone : emp.phone,
      position !== undefined ? position : emp.position,
      department !== undefined ? department : emp.department,
      hire_date !== undefined ? hire_date : emp.hire_date,
      base_salary !== undefined ? base_salary : emp.base_salary,
      bank_account !== undefined ? bank_account : emp.bank_account,
      status || emp.status,
      permissions ? JSON.stringify(permissions) : emp.permissions,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/employees/:id', (req, res) => {
  try {
    const db = getDb();
    const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
    if (!emp) {
      return res.status(404).json({ success: false, error: 'Employee not found' });
    }

    db.prepare("UPDATE employees SET status = 'inactive' WHERE id = ?").run(req.params.id);
    res.json({ success: true, data: { message: 'Employee deactivated' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/attendance', (req, res) => {
  try {
    const db = getDb();
    const { date, start_date, end_date, employee_id } = req.query;

    let query = 'SELECT a.*, e.name as employee_name FROM attendance a LEFT JOIN employees e ON a.employee_id = e.id WHERE 1=1';
    const params = [];

    if (date) { query += ' AND a.date = ?'; params.push(date); }
    if (start_date) { query += ' AND a.date >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND a.date <= ?'; params.push(end_date); }
    if (employee_id) { query += ' AND a.employee_id = ?'; params.push(employee_id); }

    query += ' ORDER BY a.date DESC, a.clock_in DESC';

    const records = db.prepare(query).all(...params);
    res.json({ success: true, data: records });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/attendance', (req, res) => {
  try {
    const db = getDb();
    const { employee_id, action, date, notes } = req.body;

    const emp = db.prepare('SELECT * FROM employees WHERE id = ? AND status = ?').get(employee_id, 'active');
    if (!emp) {
      return res.status(404).json({ success: false, error: 'Active employee not found' });
    }

    const today = date || new Date().toISOString().split('T')[0];
    const now = new Date().toTimeString().split(' ')[0];

    if (action === 'in') {
      const existing = db.prepare("SELECT * FROM attendance WHERE employee_id = ? AND date = ? AND clock_out IS NULL").get(employee_id, today);
      if (existing) {
        return res.status(400).json({ success: false, error: 'Already clocked in today' });
      }

      const result = db.prepare(`
        INSERT INTO attendance (employee_id, date, clock_in, shift_type, notes)
        VALUES (?, ?, ?, ?, ?)
      `).run(employee_id, today, now, req.body.shift_type || 'morning', notes || null);

      const record = db.prepare('SELECT a.*, e.name as employee_name FROM attendance a LEFT JOIN employees e ON a.employee_id = e.id WHERE a.id = ?').get(result.lastInsertRowid);
      res.status(201).json({ success: true, data: record });
    } else if (action === 'out') {
      const existing = db.prepare("SELECT * FROM attendance WHERE employee_id = ? AND date = ? AND clock_out IS NULL").get(employee_id, today);
      if (!existing) {
        return res.status(400).json({ success: false, error: 'No clock-in record found for today' });
      }

      db.prepare("UPDATE attendance SET clock_out = ?, notes = COALESCE(?, notes) WHERE id = ?").run(now, notes || null, existing.id);

      const record = db.prepare('SELECT a.*, e.name as employee_name FROM attendance a LEFT JOIN employees e ON a.employee_id = e.id WHERE a.id = ?').get(existing.id);
      res.json({ success: true, data: record });
    } else {
      return res.status(400).json({ success: false, error: 'Action must be "in" or "out"' });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/attendance/summary/:employee_id/:month/:year', (req, res) => {
  try {
    const db = getDb();
    const { employee_id, month, year } = req.params;

    const summary = db.prepare(`
      SELECT
        COUNT(*) as total_days,
        SUM(CASE WHEN clock_out IS NOT NULL THEN 1 ELSE 0 END) as completed_days,
        COUNT(CASE WHEN status = 'absent' THEN 1 END) as absent_days,
        COUNT(CASE WHEN status = 'late' THEN 1 END) as late_days,
        COUNT(CASE WHEN status = 'half_day' THEN 1 END) as half_days,
        SUM(CASE WHEN clock_in IS NOT NULL AND clock_out IS NOT NULL THEN
          (julianday(clock_out) - julianday(clock_in)) * 24 ELSE 0 END) as total_hours
      FROM attendance
      WHERE employee_id = ? AND strftime('%m', date) = ? AND strftime('%Y', date) = ?
    `).get(employee_id, String(month).padStart(2, '0'), String(year));

    const details = db.prepare(`
      SELECT * FROM attendance
      WHERE employee_id = ? AND strftime('%m', date) = ? AND strftime('%Y', date) = ?
      ORDER BY date
    `).all(employee_id, String(month).padStart(2, '0'), String(year));

    summary.details = details;
    res.json({ success: true, data: summary });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/leave-requests', (req, res) => {
  try {
    const db = getDb();
    const { status, employee_id, start_date, end_date } = req.query;

    let query = 'SELECT lr.*, e.name as employee_name FROM leave_requests lr LEFT JOIN employees e ON lr.employee_id = e.id WHERE 1=1';
    const params = [];

    if (status) { query += ' AND lr.status = ?'; params.push(status); }
    if (employee_id) { query += ' AND lr.employee_id = ?'; params.push(employee_id); }
    if (start_date) { query += ' AND lr.start_date >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND lr.end_date <= ?'; params.push(end_date); }

    query += ' ORDER BY lr.start_date DESC';

    const leaves = db.prepare(query).all(...params);
    res.json({ success: true, data: leaves });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/leave-requests', (req, res) => {
  try {
    const db = getDb();
    const { employee_id, start_date, end_date, type, notes } = req.body;

    const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(employee_id);
    if (!emp) {
      return res.status(404).json({ success: false, error: 'Employee not found' });
    }

    const overlapping = db.prepare(`
      SELECT COUNT(*) as count FROM leave_requests
      WHERE employee_id = ? AND status IN ('pending', 'approved')
        AND ((start_date <= ? AND end_date >= ?) OR (start_date <= ? AND end_date >= ?))
    `).get(employee_id, start_date, start_date, end_date, end_date);

    if (overlapping.count > 0) {
      return res.status(400).json({ success: false, error: 'Overlapping leave request exists' });
    }

    const result = db.prepare(`
      INSERT INTO leave_requests (employee_id, start_date, end_date, type, notes)
      VALUES (?, ?, ?, ?, ?)
    `).run(employee_id, start_date, end_date, type || 'annual', notes || null);

    const leave = db.prepare('SELECT lr.*, e.name as employee_name FROM leave_requests lr LEFT JOIN employees e ON lr.employee_id = e.id WHERE lr.id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: leave });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/leave-requests/:id/approve', (req, res) => {
  try {
    const db = getDb();
    const leave = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id);
    if (!leave) {
      return res.status(404).json({ success: false, error: 'Leave request not found' });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({ success: false, error: 'Leave request already processed' });
    }

    db.prepare("UPDATE leave_requests SET status = 'approved' WHERE id = ?").run(req.params.id);

    const days = Math.ceil((new Date(leave.end_date) - new Date(leave.start_date)) / (1000 * 60 * 60 * 24)) + 1;
    db.run('UPDATE employees SET annual_leave_balance = annual_leave_balance - ? WHERE id = ?', [days, leave.employee_id]);

    const updated = db.prepare('SELECT lr.*, e.name as employee_name FROM leave_requests lr LEFT JOIN employees e ON lr.employee_id = e.id WHERE lr.id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/leave-requests/:id/reject', (req, res) => {
  try {
    const db = getDb();
    const leave = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id);
    if (!leave) {
      return res.status(404).json({ success: false, error: 'Leave request not found' });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({ success: false, error: 'Leave request already processed' });
    }

    db.prepare("UPDATE leave_requests SET status = 'rejected', notes = COALESCE(?, notes) WHERE id = ?").run(req.body.reason || null, req.params.id);

    const updated = db.prepare('SELECT lr.*, e.name as employee_name FROM leave_requests lr LEFT JOIN employees e ON lr.employee_id = e.id WHERE lr.id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/payroll', (req, res) => {
  try {
    const db = getDb();
    const { month, year, employee_id, paid } = req.query;

    let query = 'SELECT p.*, e.name as employee_name, e.department, e.bank_account FROM payroll p LEFT JOIN employees e ON p.employee_id = e.id WHERE 1=1';
    const params = [];

    if (month) { query += ' AND p.month = ?'; params.push(parseInt(month)); }
    if (year) { query += ' AND p.year = ?'; params.push(parseInt(year)); }
    if (employee_id) { query += ' AND p.employee_id = ?'; params.push(employee_id); }
    if (paid !== undefined) { query += ' AND p.paid = ?'; params.push(paid === 'true' ? 1 : 0); }

    query += ' ORDER BY e.name';

    const records = db.prepare(query).all(...params);
    res.json({ success: true, data: records });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/payroll/calculate', (req, res) => {
  try {
    const db = getDb();
    const { month, year } = req.body;

    if (!month || !year) {
      return res.status(400).json({ success: false, error: 'month and year are required' });
    }

    const employees = db.prepare("SELECT * FROM employees WHERE status = 'active'").all();
    const results = [];

    const upsertPayroll = db.prepare(`
      INSERT INTO payroll (employee_id, month, year, base_salary, bonuses, deductions, overtime_hours, overtime_amount, cnas_amount, irg_amount, net_salary, paid, bonus_experience, bonus_position, bonus_transport, bonus_housing, bonus_performance, bonus_night_shift, absence_deduction, advance_deduction, employer_cnas)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(employee_id, month, year) DO UPDATE SET
        base_salary = excluded.base_salary, bonuses = excluded.bonuses, deductions = excluded.deductions,
        overtime_hours = excluded.overtime_hours, overtime_amount = excluded.overtime_amount,
        cnas_amount = excluded.cnas_amount, irg_amount = excluded.irg_amount, net_salary = excluded.net_salary,
        bonus_experience = excluded.bonus_experience, bonus_position = excluded.bonus_position,
        bonus_transport = excluded.bonus_transport, bonus_housing = excluded.bonus_housing,
        bonus_performance = excluded.bonus_performance, bonus_night_shift = excluded.bonus_night_shift,
        absence_deduction = excluded.absence_deduction, advance_deduction = excluded.advance_deduction,
        employer_cnas = excluded.employer_cnas
    `);

    for (const emp of employees) {
      const baseSalary = emp.base_salary || 0;

      const bonusExperience = parseFloat(req.body.bonus_experience) || 0;
      const bonusPosition = parseFloat(req.body.bonus_position) || 0;
      const bonusTransport = parseFloat(req.body.bonus_transport) || 0;
      const bonusHousing = parseFloat(req.body.bonus_housing) || 0;
      const bonusPerformance = parseFloat(req.body.bonus_performance) || 0;
      const bonusNightShift = parseFloat(req.body.bonus_night_shift) || 0;
      const absenceDeduction = parseFloat(req.body.absence_deduction) || 0;
      const advanceDeduction = parseFloat(req.body.advance_deduction) || 0;

      const attendance = db.prepare(`
        SELECT COUNT(*) as total_days,
          SUM(CASE WHEN clock_in IS NOT NULL AND clock_out IS NOT NULL THEN
            (julianday(clock_out) - julianday(clock_in)) * 24 ELSE 0 END) as total_hours
        FROM attendance
        WHERE employee_id = ? AND strftime('%m', date) = ? AND strftime('%Y', date) = ?
      `).get(emp.id, String(month).padStart(2, '0'), String(year));

      const overtimeHours = Math.max(0, (attendance.total_hours || 0) - (attendance.total_days * 8));
      const overtimeAmount = overtimeHours * (baseSalary / 173.33) * 1.5;

      const bonusesTotal = bonusExperience + bonusPosition + bonusTransport + bonusHousing + bonusPerformance + bonusNightShift;
      const grossSalary = baseSalary + bonusesTotal + overtimeAmount;

      const cnasAmount = grossSalary * 0.09;
      const monthlyIRG = calculateIRG(grossSalary * 12) / 12;
      const irgAmount = Math.max(0, monthlyIRG);
      const employerCnas = grossSalary * 0.26;

      const netSalary = Math.max(0, grossSalary - cnasAmount - irgAmount - absenceDeduction - advanceDeduction);

      upsertPayroll.run(
        emp.id, parseInt(month), parseInt(year), baseSalary,
        JSON.stringify([]), JSON.stringify([]),
        overtimeHours, overtimeAmount, cnasAmount, irgAmount, netSalary,
        bonusExperience, bonusPosition, bonusTransport, bonusHousing, bonusPerformance, bonusNightShift,
        absenceDeduction, advanceDeduction, employerCnas
      );

      const payrollRecord = db.prepare('SELECT * FROM payroll WHERE employee_id = ? AND month = ? AND year = ?').get(emp.id, parseInt(month), parseInt(year));
      results.push(payrollRecord);
    }

    res.json({ success: true, data: results });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/payroll/:id', (req, res) => {
  try {
    const db = getDb();
    const record = db.prepare(`
      SELECT p.*, e.name as employee_name, e.position, e.department, e.bank_account, e.hire_date
      FROM payroll p LEFT JOIN employees e ON p.employee_id = e.id WHERE p.id = ?
    `).get(req.params.id);

    if (!record) {
      return res.status(404).json({ success: false, error: 'Payroll record not found' });
    }

    res.json({ success: true, data: record });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/payroll/:id/pay', (req, res) => {
  try {
    const db = getDb();
    const payroll = db.prepare('SELECT * FROM payroll WHERE id = ?').get(req.params.id);
    if (!payroll) {
      return res.status(404).json({ success: false, error: 'Payroll record not found' });
    }

    if (payroll.paid) {
      return res.status(400).json({ success: false, error: 'Already paid' });
    }

    db.prepare("UPDATE payroll SET paid = 1, paid_date = datetime('now','localtime') WHERE id = ?").run(req.params.id);

    const bonusesTotal = (JSON.parse(payroll.bonuses || '[]')).reduce((s, b) => s + (b.amount || b.value || 0), 0);
    const deductionsTotal = (JSON.parse(payroll.deductions || '[]')).reduce((s, d) => s + (d.amount || d.value || 0), 0);

    db.prepare(`
      INSERT INTO salary_records (employee_id, month, year, total_gross, total_deductions, net_salary, employer_cnas)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      payroll.employee_id, payroll.month, payroll.year,
      payroll.base_salary + payroll.overtime_amount + bonusesTotal,
      payroll.cnas_amount + payroll.irg_amount + deductionsTotal,
      payroll.net_salary, payroll.cnas_amount
    );

    const emp = db.prepare('SELECT name FROM employees WHERE id = ?').get(payroll.employee_id);
    const employeeName = emp ? emp.name : 'موظف';

    const entryNum = 'AUTO-PAY-' + Date.now();
    const jeResult = db.prepare(`INSERT INTO journal_entries (entry_number, date, description, reference_type, reference_id) VALUES (?, date('now'), ?, 'payroll', ?)`).run(entryNum, 'صرف رواتب شهر ' + payroll.month + '/' + payroll.year + ' - ' + employeeName, payroll.id);
    let salAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='601'").get();
    if (!salAccount) { db.prepare("INSERT INTO accounts_chart (code, name_ar, type) VALUES ('601', 'مصروف الرواتب', 'expense')").run(); salAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='601'").get(); }
    let cashAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='101'").get();
    if (!cashAccount) { db.prepare("INSERT INTO accounts_chart (code, name_ar, type) VALUES ('101', 'النقدية', 'asset')").run(); cashAccount = db.prepare("SELECT id FROM accounts_chart WHERE code='101'").get(); }
    db.prepare(`INSERT INTO journal_lines (entry_id, account_id, debit, credit) VALUES (?, ?, ?, 0)`).run(jeResult.lastInsertRowid, salAccount.id, payroll.net_salary);
    db.prepare(`INSERT INTO journal_lines (entry_id, account_id, debit, credit) VALUES (?, ?, 0, ?)`).run(jeResult.lastInsertRowid, cashAccount.id, payroll.net_salary);

    const updated = db.prepare('SELECT * FROM payroll WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/payroll/summary/:month/:year', (req, res) => {
  try {
    const db = getDb();
    const { month, year } = req.params;

    const summary = db.prepare(`
      SELECT
        COUNT(*) as total_employees,
        SUM(base_salary) as total_base,
        SUM(overtime_amount) as total_overtime,
        SUM(cnas_amount) as total_cnas,
        SUM(irg_amount) as total_irg,
        SUM(net_salary) as total_net,
        SUM(employer_cnas) as total_employer_cnas,
        SUM(CASE WHEN paid = 1 THEN net_salary ELSE 0 END) as total_paid,
        SUM(CASE WHEN paid = 0 THEN net_salary ELSE 0 END) as total_pending,
        SUM(net_salary) + SUM(employer_cnas) as total_labor_cost
      FROM payroll
      WHERE month = ? AND year = ?
    `).get(parseInt(month), parseInt(year));

    const byDepartment = db.prepare(`
      SELECT e.department, COUNT(*) as count, SUM(p.net_salary) as total
      FROM payroll p JOIN employees e ON p.employee_id = e.id
      WHERE p.month = ? AND p.year = ?
      GROUP BY e.department
    `).all(parseInt(month), parseInt(year));

    summary.by_department = byDepartment;
    res.json({ success: true, data: summary });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/payroll/slips/:employee_id/:month/:year', (req, res) => {
  try {
    const db = getDb();
    const { employee_id, month, year } = req.params;

    const slip = db.prepare(`
      SELECT p.*, e.name as employee_name, e.position, e.department, e.bank_account, e.hire_date
      FROM payroll p LEFT JOIN employees e ON p.employee_id = e.id
      WHERE p.employee_id = ? AND p.month = ? AND p.year = ?
    `).get(employee_id, parseInt(month), parseInt(year));

    if (!slip) {
      return res.status(404).json({ success: false, error: 'Payslip not found' });
    }

    slip.bonuses = JSON.parse(slip.bonuses || '[]');
    slip.deductions = JSON.parse(slip.deductions || '[]');

    res.json({ success: true, data: slip });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/payroll/slip/:id/print', (req, res) => {
  try {
    const db = getDb();
    const record = db.prepare(`
      SELECT p.*, e.name as employee_name, e.position, e.department, e.bank_account, e.hire_date
      FROM payroll p LEFT JOIN employees e ON p.employee_id = e.id WHERE p.id = ?
    `).get(req.params.id);

    if (!record) {
      return res.status(404).json({ success: false, error: 'Payslip not found' });
    }

    const restaurantName = (db.prepare("SELECT value FROM settings WHERE key = 'restaurant_name'").get() || {}).value || 'Restaurant';
    const currency = (db.prepare("SELECT value FROM settings WHERE key = 'currency'").get() || {}).value || 'DZD';
    const taxReg = (db.prepare("SELECT value FROM settings WHERE key = 'tax_registration'").get() || {}).value || '';

    const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    const monthName = monthNames[record.month - 1] || record.month;
    const today = new Date().toLocaleDateString('fr-DZ');

    const bonusExperience = record.bonus_experience || 0;
    const bonusPosition = record.bonus_position || 0;
    const bonusTransport = record.bonus_transport || 0;
    const bonusHousing = record.bonus_housing || 0;
    const bonusPerformance = record.bonus_performance || 0;
    const bonusNightShift = record.bonus_night_shift || 0;
    const absenceDeduction = record.absence_deduction || 0;
    const advanceDeduction = record.advance_deduction || 0;
    const employerCnas = record.employer_cnas || 0;
    const bonusesTotal = bonusExperience + bonusPosition + bonusTransport + bonusHousing + bonusPerformance + bonusNightShift;
    const grossSalary = record.base_salary + bonusesTotal + record.overtime_amount;

    const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Bulletin de Paie - ${record.employee_name}</title>
<style>
  @page { size: A4; margin: 15mm; }
  body { font-family: 'Courier New', monospace; font-size: 11px; color: #000; margin: 0; padding: 20px; }
  .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #000; padding-bottom: 10px; }
  .header h1 { font-size: 18px; margin: 0 0 5px 0; text-transform: uppercase; }
  .header h2 { font-size: 14px; margin: 0 0 5px 0; }
  .header p { margin: 2px 0; font-size: 10px; }
  .section { margin-bottom: 15px; }
  .section-title { font-weight: bold; font-size: 12px; border-bottom: 1px solid #000; margin-bottom: 8px; padding-bottom: 3px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  th, td { border: 1px solid #000; padding: 4px 6px; text-align: left; }
  th { background-color: #e0e0e0; font-weight: bold; }
  .text-right { text-align: right; }
  .text-center { text-align: center; }
  .bold { font-weight: bold; }
  .total-row td { font-weight: bold; border-top: 2px solid #000; }
  .footer { margin-top: 30px; }
  .signature-line { border-top: 1px solid #000; width: 250px; margin-top: 40px; padding-top: 5px; text-align: center; }
  .no-border td { border: none; padding: 2px 6px; }
  @media print { body { padding: 0; } .no-print { display: none; } }
</style>
</head>
<body>
<div class="no-print" style="text-align:right;margin-bottom:10px;">
  <button onclick="window.print()">Imprimer</button>
  <button onclick="window.close()">Fermer</button>
</div>
<div class="header">
  <h1>${restaurantName}</h1>
  <h2>Bulletin de Paie</h2>
  <p>N° Immatriculation: ${taxReg}</p>
  <p>Période: ${monthName} ${record.year}</p>
  <p>Date d'édition: ${today}</p>
</div>

<div class="section">
  <table>
    <tr><td style="width:180px"><strong>Employé:</strong></td><td>${record.employee_name}</td></tr>
    <tr><td><strong>Poste:</strong></td><td>${record.position || '-'}</td></tr>
    <tr><td><strong>Département:</strong></td><td>${record.department || '-'}</td></tr>
    <tr><td><strong>Date d'embauche:</strong></td><td>${record.hire_date || '-'}</td></tr>
    <tr><td><strong>N° Compte Bancaire:</strong></td><td>${record.bank_account || '-'}</td></tr>
  </table>
</div>

<div class="section">
  <div class="section-title">Éléments du Salaire</div>
  <table>
    <tr><th>Libellé</th><th class="text-right">Montant (${currency})</th></tr>
    <tr><td>Salaire de Base</td><td class="text-right">${record.base_salary.toFixed(2)}</td></tr>
    ${bonusExperience > 0 ? `<tr><td>Prime d'Expérience</td><td class="text-right">${bonusExperience.toFixed(2)}</td></tr>` : ''}
    ${bonusPosition > 0 ? `<tr><td>Prime de Poste</td><td class="text-right">${bonusPosition.toFixed(2)}</td></tr>` : ''}
    ${bonusTransport > 0 ? `<tr><td>Prime de Transport</td><td class="text-right">${bonusTransport.toFixed(2)}</td></tr>` : ''}
    ${bonusHousing > 0 ? `<tr><td>Prime de Logement</td><td class="text-right">${bonusHousing.toFixed(2)}</td></tr>` : ''}
    ${bonusPerformance > 0 ? `<tr><td>Prime de Rendement</td><td class="text-right">${bonusPerformance.toFixed(2)}</td></tr>` : ''}
    ${bonusNightShift > 0 ? `<tr><td>Prime de Nuit</td><td class="text-right">${bonusNightShift.toFixed(2)}</td></tr>` : ''}
    ${record.overtime_amount > 0 ? `<tr><td>Heures Supplémentaires (${record.overtime_hours}h)</td><td class="text-right">${record.overtime_amount.toFixed(2)}</td></tr>` : ''}
    <tr class="total-row"><td>Salaire Brut</td><td class="text-right">${grossSalary.toFixed(2)}</td></tr>
  </table>
</div>

<div class="section">
  <div class="section-title">Cotisations et Retenues</div>
  <table>
    <tr><th>Libellé</th><th class="text-right">Montant (${currency})</th></tr>
    <tr><td>CNAS (9%)</td><td class="text-right">${(record.cnas_amount || 0).toFixed(2)}</td></tr>
    <tr><td>IRG (Impôt sur le Revenu)</td><td class="text-right">${(record.irg_amount || 0).toFixed(2)}</td></tr>
    ${absenceDeduction > 0 ? `<tr><td>Retenue Absences</td><td class="text-right">${absenceDeduction.toFixed(2)}</td></tr>` : ''}
    ${advanceDeduction > 0 ? `<tr><td>Retenue Avance sur Salaire</td><td class="text-right">${advanceDeduction.toFixed(2)}</td></tr>` : ''}
    <tr class="total-row"><td>Total Retenues</td><td class="text-right">${((record.cnas_amount || 0) + (record.irg_amount || 0) + absenceDeduction + advanceDeduction).toFixed(2)}</td></tr>
  </table>
</div>

<div class="section">
  <table>
    <tr style="background-color:#d4edda;"><td style="font-size:14px;font-weight:bold;">Salaire Net à Payer</td><td style="font-size:14px;font-weight:bold;text-align:right;">${(record.net_salary || 0).toFixed(2)} ${currency}</td></tr>
  </table>
</div>

<div class="section">
  <div class="section-title">Charges Patronales</div>
  <table>
    <tr><td>CNAS Employeur (26%)</td><td class="text-right">${employerCnas.toFixed(2)}</td></tr>
  </table>
</div>

<div class="footer">
  <table class="no-border">
    <tr><td style="width:50%"><div class="signature-line">Signature de l'Employé</div></td>
        <td style="width:50%"><div class="signature-line">Signature de l'Employeur</div></td></tr>
  </table>
  <p style="margin-top:15px;font-size:9px;text-align:center;">Bulletin édité le ${today} - ${restaurantName}</p>
</div>
</body>
</html>`;

    res.type('html').send(html);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/advances', (req, res) => {
  try {
    const db = getDb();
    const { employee_id } = req.query;

    let query = 'SELECT sa.*, e.name as employee_name FROM salary_advances sa LEFT JOIN employees e ON sa.employee_id = e.id WHERE 1=1';
    const params = [];

    if (employee_id) { query += ' AND sa.employee_id = ?'; params.push(employee_id); }

    query += ' ORDER BY sa.date DESC';

    const advances = db.prepare(query).all(...params);
    res.json({ success: true, data: advances });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/advances', (req, res) => {
  try {
    const db = getDb();
    const { employee_id, amount, date, reason } = req.body;

    if (!employee_id || !amount) {
      return res.status(400).json({ success: false, error: 'employee_id and amount are required' });
    }

    const emp = db.prepare('SELECT * FROM employees WHERE id = ?').get(employee_id);
    if (!emp) {
      return res.status(404).json({ success: false, error: 'Employee not found' });
    }

    const result = db.prepare(`
      INSERT INTO salary_advances (employee_id, amount, date, reason)
      VALUES (?, ?, ?, ?)
    `).run(employee_id, parseFloat(amount), date || new Date().toISOString().split('T')[0], reason || null);

    const advance = db.prepare('SELECT sa.*, e.name as employee_name FROM salary_advances sa LEFT JOIN employees e ON sa.employee_id = e.id WHERE sa.id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: advance });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/advances/:id/repay', (req, res) => {
  try {
    const db = getDb();
    const advance = db.prepare('SELECT * FROM salary_advances WHERE id = ?').get(req.params.id);
    if (!advance) {
      return res.status(404).json({ success: false, error: 'Advance record not found' });
    }

    if (advance.repaid) {
      return res.status(400).json({ success: false, error: 'Already repaid' });
    }

    db.prepare("UPDATE salary_advances SET repaid = 1, repaid_date = datetime('now','localtime') WHERE id = ?").run(req.params.id);

    const updated = db.prepare('SELECT sa.*, e.name as employee_name FROM salary_advances sa LEFT JOIN employees e ON sa.employee_id = e.id WHERE sa.id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/payroll/export/:month/:year', (req, res) => {
  try {
    const db = getDb();
    const { month, year } = req.params;

    const records = db.prepare(`
      SELECT p.*, e.name as employee_name, e.position, e.department
      FROM payroll p LEFT JOIN employees e ON p.employee_id = e.id
      WHERE p.month = ? AND p.year = ?
      ORDER BY e.department, e.name
    `).all(parseInt(month), parseInt(year));

    const restaurantName = (db.prepare("SELECT value FROM settings WHERE key = 'restaurant_name'").get() || {}).value || 'Restaurant';
    const currency = (db.prepare("SELECT value FROM settings WHERE key = 'currency'").get() || {}).value || 'DZD';
    const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    const monthName = monthNames[parseInt(month) - 1] || month;
    const today = new Date().toLocaleDateString('fr-DZ');

    let totalBase = 0, totalOt = 0, totalCnas = 0, totalIrg = 0, totalNet = 0, totalEmployerCnas = 0;

    let rows = '';
    for (const r of records) {
      const bExp = r.bonus_experience || 0;
      const bPos = r.bonus_position || 0;
      const bTrans = r.bonus_transport || 0;
      const bHous = r.bonus_housing || 0;
      const bPerf = r.bonus_performance || 0;
      const bNight = r.bonus_night_shift || 0;
      const bonusSum = bExp + bPos + bTrans + bHous + bPerf + bNight;
      const gross = (r.base_salary || 0) + bonusSum + (r.overtime_amount || 0);
      const empCnas = r.employer_cnas || 0;

      totalBase += r.base_salary || 0;
      totalOt += r.overtime_amount || 0;
      totalCnas += r.cnas_amount || 0;
      totalIrg += r.irg_amount || 0;
      totalNet += r.net_salary || 0;
      totalEmployerCnas += empCnas;

      rows += `<tr>
        <td>${r.employee_name}</td>
        <td>${r.position || '-'}</td>
        <td>${r.department || '-'}</td>
        <td class="text-right">${(r.base_salary || 0).toFixed(2)}</td>
        <td class="text-right">${bonusSum.toFixed(2)}</td>
        <td class="text-right">${(r.overtime_amount || 0).toFixed(2)}</td>
        <td class="text-right">${gross.toFixed(2)}</td>
        <td class="text-right">${(r.cnas_amount || 0).toFixed(2)}</td>
        <td class="text-right">${(r.irg_amount || 0).toFixed(2)}</td>
        <td class="text-right">${(r.net_salary || 0).toFixed(2)}</td>
        <td class="text-right">${empCnas.toFixed(2)}</td>
        <td class="text-right">${((r.net_salary || 0) + empCnas).toFixed(2)}</td>
        <td class="text-center">${r.paid ? 'Oui' : 'Non'}</td>
      </tr>`;
    }

    const totalLaborCost = totalNet + totalEmployerCnas;

    const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>État de Paie - ${monthName} ${year}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  body { font-family: Arial, sans-serif; font-size: 10px; margin: 0; padding: 15px; }
  .header { text-align: center; margin-bottom: 15px; border-bottom: 2px solid #000; padding-bottom: 8px; }
  .header h1 { font-size: 16px; margin: 0 0 3px 0; }
  .header p { margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; font-size: 9px; }
  th, td { border: 1px solid #333; padding: 3px 4px; }
  th { background-color: #d0d0d0; font-weight: bold; text-align: center; }
  .text-right { text-align: right; }
  .text-center { text-align: center; }
  .total-row { font-weight: bold; background-color: #e8e8e8; }
  .grand-total-row { font-weight: bold; background-color: #c0c0c0; font-size: 10px; }
  .no-print { display: none; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
<div class="no-print" style="text-align:right;margin-bottom:10px;">
  <button onclick="window.print()">Imprimer</button>
  <button onclick="window.close()">Fermer</button>
</div>
<div class="header">
  <h1>${restaurantName}</h1>
  <h2>État de Paie - ${monthName} ${year}</h2>
  <p>Date d'édition: ${today} | ${currency}</p>
</div>
<table>
  <thead>
    <tr>
      <th>Employé</th><th>Poste</th><th>Département</th>
      <th>Salaire Base</th><th>Primes</th><th>HS</th><th>Brut</th>
      <th>CNAS</th><th>IRG</th><th>Net</th>
      <th>CNAS Employ.</th><th>Coût Total</th><th>Payé</th>
    </tr>
  </thead>
  <tbody>
    ${rows}
  </tbody>
  <tfoot>
    <tr class="total-row">
      <td colspan="3">Totaux (${records.length} employés)</td>
      <td class="text-right">${totalBase.toFixed(2)}</td>
      <td class="text-right"></td>
      <td class="text-right">${totalOt.toFixed(2)}</td>
      <td class="text-right"></td>
      <td class="text-right">${totalCnas.toFixed(2)}</td>
      <td class="text-right">${totalIrg.toFixed(2)}</td>
      <td class="text-right">${totalNet.toFixed(2)}</td>
      <td class="text-right">${totalEmployerCnas.toFixed(2)}</td>
      <td class="text-right">${totalLaborCost.toFixed(2)}</td>
      <td></td>
    </tr>
  </tfoot>
</table>
<p style="margin-top:10px;font-size:8px;text-align:center;">${restaurantName} - Bulletin édité le ${today}</p>
</body>
</html>`;

    res.type('html').send(html);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/attendance/auto-missed', (req, res) => {
  try {
    const db = getDb();
    const today = new Date().toISOString().split('T')[0];

    const activeEmployees = db.prepare("SELECT id, name, position, department FROM employees WHERE status = 'active'").all();

    const absentEmployees = [];
    for (const emp of activeEmployees) {
      const attendanceToday = db.prepare("SELECT COUNT(*) as count FROM attendance WHERE employee_id = ? AND date = ?").get(emp.id, today);
      if (attendanceToday.count === 0) {
        absentEmployees.push({
          id: emp.id,
          name: emp.name,
          position: emp.position,
          department: emp.department,
          date: today,
          status: 'absent'
        });
      }
    }

    res.json({ success: true, data: absentEmployees });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
