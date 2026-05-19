import { useState, useEffect } from 'react';
import {
  Plus, X, Loader2, FileText, ChevronDown, ChevronUp,
  Calendar, Search, Balance
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getJournal, createJournalEntry, getChartOfAccounts
} from '../../utils/api';

export default function JournalPage() {
  const [entries, setEntries] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState({});
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [form, setForm] = useState({
    entry_date: new Date().toISOString().split('T')[0],
    description: '',
    reference: 'manual',
    lines: [{ account_id: '', debit: '', credit: '' }],
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [jRes, aRes] = await Promise.all([
        getJournal(),
        getChartOfAccounts(),
      ]);
      if (jRes.success) setEntries(jRes.data || []);
      if (aRes.success) setAccounts(aRes.data || []);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const filtered = entries.filter((e) => {
    if (startDate && new Date(e.entry_date) < new Date(startDate)) return false;
    if (endDate && new Date(e.entry_date) > new Date(endDate + 'T23:59:59')) return false;
    return true;
  });

  const addLine = () => {
    setForm((prev) => ({
      ...prev,
      lines: [...prev.lines, { account_id: '', debit: '', credit: '' }],
    }));
  };

  const removeLine = (idx) => {
    setForm((prev) => ({
      ...prev,
      lines: prev.lines.filter((_, i) => i !== idx),
    }));
  };

  const updateLine = (idx, field, value) => {
    setForm((prev) => {
      const lines = [...prev.lines];
      lines[idx] = { ...lines[idx], [field]: value };
      return { ...prev, lines };
    });
  };

  const totalDebit = form.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCredit = form.lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isBalanced) {
      toast.error('مجموع المدين لا يساوي مجموع الدائن');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        entry_date: form.entry_date,
        description: form.description,
        reference: form.reference,
        lines: form.lines.map((l) => ({
          account_id: Number(l.account_id),
          debit: Number(l.debit) || 0,
          credit: Number(l.credit) || 0,
        })),
      };
      const res = await createJournalEntry(payload);
      if (res.success) {
        toast.success('تم إضافة القيد');
        setShowModal(false);
        setForm({
          entry_date: new Date().toISOString().split('T')[0],
          description: '',
          reference: 'manual',
          lines: [{ account_id: '', debit: '', credit: '' }],
        });
        fetchData();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const toggleExpand = (id) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <FileText className="w-6 h-6 text-emerald-600" /> قيود اليومية
        </h1>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة قيد
        </button>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-gray-500" />
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" />
          <span className="text-gray-400">—</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th></th>
                <th>رقم القيد</th>
                <th>التاريخ</th>
                <th>الوصف</th>
                <th>نوع المرجع</th>
                <th>مجموع المدين</th>
                <th>مجموع الدائن</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry) => (
                <>
                  <tr key={entry.id} className="cursor-pointer hover:bg-gray-50" onClick={() => toggleExpand(entry.id)}>
                    <td>
                      {expanded[entry.id]
                        ? <ChevronUp className="w-4 h-4 text-gray-400" />
                        : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </td>
                    <td className="font-mono text-sm">#{entry.id}</td>
                    <td>{entry.entry_date ? new Date(entry.entry_date).toLocaleDateString('ar-SA') : '—'}</td>
                    <td className="max-w-[200px] truncate">{entry.description}</td>
                    <td>{entry.reference || 'يدوي'}</td>
                    <td className="font-medium" dir="ltr">{Number(entry.total_debit || 0).toLocaleString('ar-SA')}</td>
                    <td className="font-medium" dir="ltr">{Number(entry.total_credit || 0).toLocaleString('ar-SA')}</td>
                  </tr>
                  {expanded[entry.id] && (
                    <tr key={`det-${entry.id}`}>
                      <td colSpan={7} className="bg-gray-50 p-4">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b text-gray-500">
                              <th className="text-right p-2">الحساب</th>
                              <th className="text-right p-2">مدين</th>
                              <th className="text-right p-2">دائن</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(entry.lines || []).map((line, i) => {
                              const acc = accounts.find((a) => a.id === line.account_id);
                              return (
                                <tr key={i} className="border-b border-gray-100">
                                  <td className="p-2">{acc?.name || line.account_name || '—'}</td>
                                  <td className="p-2 font-mono" dir="ltr">{Number(line.debit || 0).toLocaleString('ar-SA')}</td>
                                  <td className="p-2 font-mono" dir="ltr">{Number(line.credit || 0).toLocaleString('ar-SA')}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="text-center text-gray-400 py-8">لا توجد قيود</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-gray-800">إضافة قيد يومية</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">التاريخ</label>
                  <input required type="date" value={form.entry_date} onChange={(e) => setForm({ ...form, entry_date: e.target.value })} className="input w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">نوع المرجع</label>
                  <select value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className="input w-full">
                    <option value="manual">يدوي</option>
                    <option value="sales">مبيعات</option>
                    <option value="purchase">مشتريات</option>
                    <option value="payroll">رواتب</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الوصف</label>
                <input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input w-full" />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-gray-700">بنود القيد</label>
                  <button type="button" onClick={addLine} className="text-sm text-emerald-600 hover:text-emerald-700 font-medium">+ إضافة بند</button>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-gray-500">
                      <th className="text-right p-2">الحساب</th>
                      <th className="text-right p-2">مدين</th>
                      <th className="text-right p-2">دائن</th>
                      <th className="p-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.lines.map((line, idx) => (
                      <tr key={idx}>
                        <td className="p-1">
                          <select required value={line.account_id} onChange={(e) => updateLine(idx, 'account_id', e.target.value)} className="input w-full text-sm">
                            <option value="">اختر الحساب</option>
                            {accounts.map((a) => (
                              <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1">
                          <input type="number" value={line.debit} onChange={(e) => updateLine(idx, 'debit', e.target.value)} className="input w-full text-sm" placeholder="0" />
                        </td>
                        <td className="p-1">
                          <input type="number" value={line.credit} onChange={(e) => updateLine(idx, 'credit', e.target.value)} className="input w-full text-sm" placeholder="0" />
                        </td>
                        <td className="p-1">
                          {form.lines.length > 1 && (
                            <button type="button" onClick={() => removeLine(idx)} className="text-red-500 hover:text-red-700 p-1">
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                <span className="text-sm text-gray-600">مجموع المدين: <strong className="font-mono">{totalDebit.toLocaleString('ar-SA')}</strong></span>
                <span className="text-sm text-gray-600">مجموع الدائن: <strong className="font-mono">{totalCredit.toLocaleString('ar-SA')}</strong></span>
                <span className={`text-sm font-medium ${isBalanced ? 'text-emerald-600' : 'text-red-600'}`}>
                  {isBalanced ? '✓ متوازن' : '✗ غير متوازن'}
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
                <button type="submit" disabled={saving || !isBalanced} className="btn-primary flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  حفظ القيد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
