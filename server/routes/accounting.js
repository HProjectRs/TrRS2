const express = require('express');
const router = express.Router();
const { getDb } = require('../db');
const { v4: uuidv4 } = require('uuid');

router.get('/accounts/chart', (req, res) => {
  try {
    const db = getDb();
    const { type } = req.query;

    let query = 'SELECT * FROM accounts_chart WHERE 1=1';
    const params = [];

    if (type) { query += ' AND type = ?'; params.push(type); }

    query += ' ORDER BY code';

    const accounts = db.prepare(query).all(...params);
    res.json({ success: true, data: accounts });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/accounts/chart', (req, res) => {
  try {
    const db = getDb();
    const { code, name_ar, type, parent_id } = req.body;

    if (!code || !name_ar || !type) {
      return res.status(400).json({ success: false, error: 'code, name_ar, and type are required' });
    }

    const existing = db.prepare('SELECT id FROM accounts_chart WHERE code = ?').get(code);
    if (existing) {
      return res.status(400).json({ success: false, error: 'Account code already exists' });
    }

    const result = db.prepare(`
      INSERT INTO accounts_chart (code, name_ar, type, parent_id)
      VALUES (?, ?, ?, ?)
    `).run(code, name_ar, type, parent_id || null);

    const account = db.prepare('SELECT * FROM accounts_chart WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: account });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/journal', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date, account_id } = req.query;

    let query = `
      SELECT je.*,
        (SELECT json_group_array(json_object('id', jl.id, 'account_id', jl.account_id, 'account_code', ac.code, 'account_name', ac.name_ar, 'debit', jl.debit, 'credit', jl.credit, 'notes', jl.notes))
         FROM journal_lines jl LEFT JOIN accounts_chart ac ON jl.account_id = ac.id WHERE jl.entry_id = je.id) as lines
      FROM journal_entries je
      WHERE 1=1
    `;
    const params = [];

    if (start_date) { query += ' AND je.date >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND je.date <= ?'; params.push(end_date); }
    if (account_id) {
      query += ' AND je.id IN (SELECT entry_id FROM journal_lines WHERE account_id = ?)';
      params.push(account_id);
    }

    query += ' ORDER BY je.date DESC, je.id DESC';

    const entries = db.prepare(query).all(...params);
    res.json({ success: true, data: entries });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/journal', (req, res) => {
  try {
    const db = getDb();
    const { date, description, reference_type, reference_id, lines } = req.body;

    if (!date || !lines || lines.length === 0) {
      return res.status(400).json({ success: false, error: 'date and lines are required' });
    }

    let totalDebit = 0;
    let totalCredit = 0;

    for (const line of lines) {
      totalDebit += line.debit || 0;
      totalCredit += line.credit || 0;
    }

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      return res.status(400).json({ success: false, error: `Debit (${totalDebit}) must equal Credit (${totalCredit})` });
    }

    const entryNumber = 'JE-' + Date.now();

    const result = db.prepare(`
      INSERT INTO journal_entries (entry_number, date, description, reference_type, reference_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(entryNumber, date, description || null, reference_type || null, reference_id || null);

    const entryId = result.lastInsertRowid;

    const insertLine = db.prepare(`
      INSERT INTO journal_lines (entry_id, account_id, debit, credit, notes)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const line of lines) {
      insertLine.run(entryId, line.account_id, line.debit || 0, line.credit || 0, line.notes || null);

      const account = db.prepare('SELECT * FROM accounts_chart WHERE id = ?').get(line.account_id);
      if (account) {
        const balanceChange = (line.debit || 0) - (line.credit || 0);
        if (account.type === 'asset' || account.type === 'expense') {
          db.prepare('UPDATE accounts_chart SET balance = balance + ? WHERE id = ?').run(balanceChange, line.account_id);
        } else {
          db.prepare('UPDATE accounts_chart SET balance = balance - ? WHERE id = ?').run(balanceChange, line.account_id);
        }
      }
    }

    const entry = db.prepare(`
      SELECT je.*,
        (SELECT json_group_array(json_object('id', jl.id, 'account_id', jl.account_id, 'account_code', ac.code, 'account_name', ac.name_ar, 'debit', jl.debit, 'credit', jl.credit, 'notes', jl.notes))
         FROM journal_lines jl LEFT JOIN accounts_chart ac ON jl.account_id = ac.id WHERE jl.entry_id = je.id) as lines
      FROM journal_entries je WHERE je.id = ?
    `).get(entryId);

    res.status(201).json({ success: true, data: entry });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/journal/:id', (req, res) => {
  try {
    const db = getDb();
    const entry = db.prepare(`
      SELECT je.*,
        (SELECT json_group_array(json_object('id', jl.id, 'account_id', jl.account_id, 'account_code', ac.code, 'account_name', ac.name_ar, 'debit', jl.debit, 'credit', jl.credit, 'notes', jl.notes))
         FROM journal_lines jl LEFT JOIN accounts_chart ac ON jl.account_id = ac.id WHERE jl.entry_id = je.id) as lines
      FROM journal_entries je WHERE je.id = ?
    `).get(req.params.id);

    if (!entry) {
      return res.status(404).json({ success: false, error: 'Journal entry not found' });
    }

    res.json({ success: true, data: entry });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/ledger/:account_id', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;

    const account = db.prepare('SELECT * FROM accounts_chart WHERE id = ?').get(req.params.account_id);
    if (!account) {
      return res.status(404).json({ success: false, error: 'Account not found' });
    }

    let query = `
      SELECT jl.*, je.date, je.entry_number, je.description
      FROM journal_lines jl
      JOIN journal_entries je ON jl.entry_id = je.id
      WHERE jl.account_id = ?
    `;
    const params = [req.params.account_id];

    if (start_date) { query += ' AND je.date >= ?'; params.push(start_date); }
    if (end_date) { query += ' AND je.date <= ?'; params.push(end_date); }

    query += ' ORDER BY je.date ASC, je.id ASC';

    const lines = db.prepare(query).all(...params);

    let runningBalance = account.balance;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (account.type === 'asset' || account.type === 'expense') {
        runningBalance += line.debit - line.credit;
      } else {
        runningBalance -= line.debit - line.credit;
      }
      line.balance = runningBalance;
    }

    res.json({ success: true, data: { account, lines, running_balance: runningBalance } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/trial-balance', (req, res) => {
  try {
    const db = getDb();
    const { as_of_date } = req.query;

    let query = `
      SELECT ac.id, ac.code, ac.name_ar, ac.type,
        COALESCE(SUM(jl.debit), 0) as total_debit,
        COALESCE(SUM(jl.credit), 0) as total_credit,
        CASE WHEN ac.type IN ('asset', 'expense')
          THEN COALESCE(SUM(jl.debit), 0) - COALESCE(SUM(jl.credit), 0)
          ELSE COALESCE(SUM(jl.credit), 0) - COALESCE(SUM(jl.debit), 0)
        END as balance
      FROM accounts_chart ac
      LEFT JOIN journal_lines jl ON ac.id = jl.account_id
      LEFT JOIN journal_entries je ON jl.entry_id = je.id
    `;
    const params = [];

    if (as_of_date) {
      query += ' WHERE je.date <= ?';
      params.push(as_of_date);
    }

    query += ' GROUP BY ac.id, ac.code, ac.name_ar, ac.type ORDER BY ac.code';

    const accounts = db.prepare(query).all(...params);

    const totals = {
      total_debit: accounts.reduce((s, a) => s + a.total_debit, 0),
      total_credit: accounts.reduce((s, a) => s + a.total_credit, 0),
    };

    res.json({ success: true, data: { accounts, totals } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/balance-sheet', (req, res) => {
  try {
    const db = getDb();
    const { date } = req.query;

    const dateFilter = date ? ' AND je.date <= ?' : '';
    const dateParams = date ? [date] : [];

    const getAccountsByType = (type) => {
      return db.prepare(`
        SELECT ac.code, ac.name_ar,
          CASE WHEN ac.type IN ('asset', 'expense')
            THEN COALESCE(SUM(jl.debit), 0) - COALESCE(SUM(jl.credit), 0)
            ELSE COALESCE(SUM(jl.credit), 0) - COALESCE(SUM(jl.debit), 0)
          END as balance
        FROM accounts_chart ac
        LEFT JOIN journal_lines jl ON ac.id = jl.account_id
        LEFT JOIN journal_entries je ON jl.entry_id = je.id
        WHERE ac.type = ?${dateFilter}
        GROUP BY ac.id
        ORDER BY ac.code
      `).all(type, ...dateParams);
    };

    const assets = getAccountsByType('asset');
    const liabilities = getAccountsByType('liability');
    const equity = getAccountsByType('equity');

    const totalAssets = assets.reduce((s, a) => s + a.balance, 0);
    const totalLiabilities = liabilities.reduce((s, a) => s + a.balance, 0);
    const totalEquity = equity.reduce((s, a) => s + a.balance, 0);

    res.json({
      success: true,
      data: {
        assets,
        liabilities,
        equity,
        total_assets: totalAssets,
        total_liabilities: totalLiabilities,
        total_equity: totalEquity,
        verified: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/profit-loss', (req, res) => {
  try {
    const db = getDb();
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({ success: false, error: 'start_date and end_date are required' });
    }

    const revenue = db.prepare(`
      SELECT COALESCE(SUM(jl.credit - jl.debit), 0) as total
      FROM journal_lines jl
      JOIN journal_entries je ON jl.entry_id = je.id
      JOIN accounts_chart ac ON jl.account_id = ac.id
      WHERE ac.type = 'revenue' AND je.date BETWEEN ? AND ?
    `).get(start_date, end_date);

    const cogs = db.prepare(`
      SELECT COALESCE(SUM(jl.debit - jl.credit), 0) as total
      FROM journal_lines jl
      JOIN journal_entries je ON jl.entry_id = je.id
      JOIN accounts_chart ac ON jl.account_id = ac.id
      WHERE ac.type = 'expense' AND ac.code >= '500' AND ac.code < '600' AND je.date BETWEEN ? AND ?
    `).get(start_date, end_date);

    const operatingExpenses = db.prepare(`
      SELECT COALESCE(SUM(jl.debit - jl.credit), 0) as total
      FROM journal_lines jl
      JOIN journal_entries je ON jl.entry_id = je.id
      JOIN accounts_chart ac ON jl.account_id = ac.id
      WHERE ac.type = 'expense' AND (ac.code < '500' OR ac.code >= '600') AND je.date BETWEEN ? AND ?
    `).get(start_date, end_date);

    const tvaCollected = db.prepare(`
      SELECT COALESCE(SUM(jl.credit - jl.debit), 0) as total
      FROM journal_lines jl
      JOIN journal_entries je ON jl.entry_id = je.id
      JOIN accounts_chart ac ON jl.account_id = ac.id
      WHERE ac.type = 'liability' AND (ac.code LIKE '2%' OR ac.name_ar LIKE '%TVA%' OR ac.name_ar LIKE '%ضريبة%' OR ac.name_ar LIKE '%tax%') AND je.date BETWEEN ? AND ?
    `).get(start_date, end_date);

    const totalExpenses = cogs.total + operatingExpenses.total;
    const grossProfit = revenue.total - cogs.total;
    const netProfit = revenue.total - totalExpenses;

    const revenueByAccount = db.prepare(`
      SELECT ac.code, ac.name_ar, SUM(jl.credit - jl.debit) as amount
      FROM journal_lines jl
      JOIN journal_entries je ON jl.entry_id = je.id
      JOIN accounts_chart ac ON jl.account_id = ac.id
      WHERE ac.type = 'revenue' AND je.date BETWEEN ? AND ?
      GROUP BY ac.id ORDER BY amount DESC
    `).all(start_date, end_date);

    const expenseByAccount = db.prepare(`
      SELECT ac.code, ac.name_ar, SUM(jl.debit - jl.credit) as amount,
        CASE WHEN ac.code >= '500' AND ac.code < '600' THEN 'cogs' ELSE 'operating' END as expense_type
      FROM journal_lines jl
      JOIN journal_entries je ON jl.entry_id = je.id
      JOIN accounts_chart ac ON jl.account_id = ac.id
      WHERE ac.type = 'expense' AND je.date BETWEEN ? AND ?
      GROUP BY ac.id ORDER BY amount DESC
    `).all(start_date, end_date);

    const salesByDay = db.prepare(`
      SELECT date(je.date) as day, SUM(jl.credit - jl.debit) as amount
      FROM journal_lines jl
      JOIN journal_entries je ON jl.entry_id = je.id
      JOIN accounts_chart ac ON jl.account_id = ac.id
      WHERE ac.type = 'revenue' AND je.date BETWEEN ? AND ?
      GROUP BY day ORDER BY day
    `).all(start_date, end_date);

    res.json({
      success: true,
      data: {
        start_date,
        end_date,
        total_revenue: revenue.total,
        cogs: cogs.total,
        gross_profit: grossProfit,
        operating_expenses: operatingExpenses.total,
        total_expenses: totalExpenses,
        tva_collected: tvaCollected.total,
        net_profit: netProfit,
        revenue_by_account: revenueByAccount,
        expense_by_account: expenseByAccount,
        sales_by_day: salesByDay
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/cash-register', (req, res) => {
  try {
    const db = getDb();
    const { date, status } = req.query;

    let query = 'SELECT * FROM cash_register WHERE 1=1';
    const params = [];

    if (date) { query += ' AND date = ?'; params.push(date); }
    if (status) { query += ' AND status = ?'; params.push(status); }

    query += ' ORDER BY opened_at DESC';

    const registers = db.prepare(query).all(...params);
    res.json({ success: true, data: registers });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/cash-register/open', (req, res) => {
  try {
    const db = getDb();
    const { opened_by, opening_balance } = req.body;
    const today = new Date().toISOString().split('T')[0];

    const existing = db.prepare("SELECT * FROM cash_register WHERE date = ? AND status = 'open'").get(today);
    if (existing) {
      return res.status(400).json({ success: false, error: 'Cash register already open for today' });
    }

    const result = db.prepare(`
      INSERT INTO cash_register (date, expected_cash, actual_cash, opened_by, opened_at, status)
      VALUES (?, ?, ?, ?, datetime('now','localtime'), 'open')
    `).run(today, opening_balance || 0, opening_balance || 0, opened_by || null);

    const register = db.prepare('SELECT * FROM cash_register WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: register });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/cash-register/close/:id', (req, res) => {
  try {
    const db = getDb();
    const { actual_cash, closed_by, notes } = req.body;

    const register = db.prepare('SELECT * FROM cash_register WHERE id = ?').get(req.params.id);
    if (!register) {
      return res.status(404).json({ success: false, error: 'Cash register record not found' });
    }

    if (register.status === 'closed') {
      return res.status(400).json({ success: false, error: 'Already closed' });
    }

    const expectedCash = register.expected_cash;
    const variance = (actual_cash || 0) - expectedCash;

    db.prepare(`
      UPDATE cash_register SET actual_cash = ?, variance = ?, closed_by = ?, closed_at = datetime('now','localtime'),
        status = 'closed', notes = COALESCE(?, notes)
      WHERE id = ?
    `).run(actual_cash || 0, variance, closed_by || null, notes || null, req.params.id);

    const updated = db.prepare('SELECT * FROM cash_register WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/tax-records', (req, res) => {
  try {
    const db = getDb();
    const { period, status } = req.query;

    let query = 'SELECT * FROM tax_records WHERE 1=1';
    const params = [];

    if (period) { query += ' AND period = ?'; params.push(period); }
    if (status) { query += ' AND status = ?'; params.push(status); }

    query += ' ORDER BY period DESC';

    const records = db.prepare(query).all(...params);
    res.json({ success: true, data: records });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/tax-records', (req, res) => {
  try {
    const db = getDb();
    const { period, type, taxable_amount, tax_amount, status, notes } = req.body;

    const result = db.prepare(`
      INSERT INTO tax_records (period, type, taxable_amount, tax_amount, status, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(period, type || 'vat', taxable_amount || 0, tax_amount || 0, status || 'pending', notes || null);

    const record = db.prepare('SELECT * FROM tax_records WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: record });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
