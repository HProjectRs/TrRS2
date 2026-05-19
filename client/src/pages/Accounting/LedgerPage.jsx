import { useState, useEffect } from 'react';
import {
  BookOpen, Calendar, Loader2, Search, ArrowLeftRight
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getLedger, getChartOfAccounts } from '../../utils/api';

export default function LedgerPage() {
  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState('');
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchAccounts = async () => {
    try {
      const res = await getChartOfAccounts();
      if (res.success) setAccounts(res.data || []);
    } catch (err) {}
  };

  useEffect(() => { fetchAccounts(); }, []);

  const fetchLedger = async () => {
    if (!accountId) return;
    setLoading(true);
    try {
      const res = await getLedger(accountId);
      if (res.success) setEntries(res.data || []);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accountId) fetchLedger();
  }, [accountId]);

  const filtered = entries.filter((e) => {
    if (startDate && new Date(e.entry_date) < new Date(startDate)) return false;
    if (endDate && new Date(e.entry_date) > new Date(endDate + 'T23:59:59')) return false;
    return true;
  });

  let runningBalance = 0;
  const selectedAccount = accounts.find((a) => a.id === Number(accountId));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-emerald-600" /> الأستاذ العام
        </h1>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-[250px]">
          <Search className="w-5 h-5 text-gray-500" />
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="input flex-1">
            <option value="">اختر الحساب</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-gray-500" />
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" />
          <span className="text-gray-400">—</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" />
        </div>
      </div>

      {!accountId ? (
        <div className="flex flex-col items-center justify-center h-64 text-gray-400">
          <ArrowLeftRight className="w-12 h-12 mb-3" />
          <p>اختر حساباً لعرض الأستاذ</p>
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className="card">
              <p className="text-sm text-gray-500">رصيد افتتاحي</p>
              <p className="text-xl font-bold text-gray-800">{Number(selectedAccount?.opening_balance || 0).toLocaleString('ar-SA')}</p>
            </div>
            <div className="card">
              <p className="text-sm text-gray-500">الرصيد الحالي</p>
              <p className="text-xl font-bold text-emerald-700">{Number(selectedAccount?.balance || 0).toLocaleString('ar-SA')}</p>
            </div>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>رقم القيد</th>
                  <th>البيان</th>
                  <th>مدين</th>
                  <th>دائن</th>
                  <th>الرصيد</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry, i) => {
                  const debit = Number(entry.debit) || 0;
                  const credit = Number(entry.credit) || 0;
                  runningBalance += debit - credit;
                  return (
                    <tr key={entry.id || i}>
                      <td>{entry.entry_date ? new Date(entry.entry_date).toLocaleDateString('ar-SA') : '—'}</td>
                      <td className="font-mono text-sm">#{entry.journal_entry_id || entry.entry_id}</td>
                      <td>{entry.description || '—'}</td>
                      <td className="font-mono" dir="ltr">{debit > 0 ? debit.toLocaleString('ar-SA') : '—'}</td>
                      <td className="font-mono" dir="ltr">{credit > 0 ? credit.toLocaleString('ar-SA') : '—'}</td>
                      <td className="font-mono font-bold" dir="ltr">{runningBalance.toLocaleString('ar-SA')}</td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={6} className="text-center text-gray-400 py-8">لا توجد حركات</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
