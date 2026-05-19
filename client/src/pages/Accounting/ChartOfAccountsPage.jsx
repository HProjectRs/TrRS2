import { useState, useEffect } from 'react';
import {
  Plus, X, Loader2, BookOpen, ChevronDown, ChevronLeft,
  FolderOpen, FileText
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getChartOfAccounts, addAccount } from '../../utils/api';

const accountTypes = [
  { value: 'asset', label: 'أصل' },
  { value: 'liability', label: 'خصم' },
  { value: 'equity', label: 'حقوق ملكية' },
  { value: 'revenue', label: 'إيراد' },
  { value: 'expense', label: 'مصروف' },
];

const typeColors = {
  asset: 'text-blue-600 bg-blue-50',
  liability: 'text-red-600 bg-red-50',
  equity: 'text-violet-600 bg-violet-50',
  revenue: 'text-emerald-600 bg-emerald-50',
  expense: 'text-amber-600 bg-amber-50',
};

export default function ChartOfAccountsPage() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedTypes, setExpandedTypes] = useState({});
  const [form, setForm] = useState({ code: '', name: '', type: 'asset', parent_id: '' });

  const fetchAccounts = async () => {
    setLoading(true);
    try {
      const res = await getChartOfAccounts();
      if (res.success) setAccounts(res.data || []);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAccounts(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await addAccount({
        ...form,
        parent_id: form.parent_id ? Number(form.parent_id) : null,
      });
      if (res.success) {
        toast.success('تم إضافة الحساب');
        setShowModal(false);
        setForm({ code: '', name: '', type: 'asset', parent_id: '' });
        fetchAccounts();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const toggleType = (type) => {
    setExpandedTypes((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const grouped = accountTypes.map((t) => ({
    ...t,
    accounts: accounts.filter((a) => a.type === t.value),
  }));

  const parentAccounts = accounts.filter((a) => !a.parent_id);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-emerald-600" /> دليل الحسابات
        </h1>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة حساب
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="space-y-4">
          {grouped.map((group) => (
            <div key={group.value} className="card overflow-hidden">
              <button
                onClick={() => toggleType(group.value)}
                className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition"
              >
                <div className="flex items-center gap-3">
                  <FolderOpen className="w-5 h-5 text-gray-500" />
                  <span className="font-bold text-gray-800">{group.label}</span>
                  <span className="text-sm text-gray-400">({group.accounts.length})</span>
                </div>
                {expandedTypes[group.value] ? <ChevronDown className="w-5 h-5 text-gray-400" /> : <ChevronLeft className="w-5 h-5 text-gray-400" />}
              </button>
              {expandedTypes[group.value] && (
                <div className="table-container border-t">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>رمز الحساب</th>
                        <th>اسم الحساب</th>
                        <th>النوع</th>
                        <th>الحساب الأب</th>
                        <th>الرصيد</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.accounts.map((acc) => {
                        const parent = accounts.find((a) => a.id === acc.parent_id);
                        return (
                          <tr key={acc.id}>
                            <td dir="ltr" className="text-left font-mono text-sm">{acc.code}</td>
                            <td className="font-medium">{acc.name}</td>
                            <td>
                              <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${typeColors[acc.type] || ''}`}>
                                {accountTypes.find((t) => t.value === acc.type)?.label || acc.type}
                              </span>
                            </td>
                            <td className="text-gray-500">{parent?.name || '—'}</td>
                            <td className="font-medium" dir="ltr">{Number(acc.balance || 0).toLocaleString('ar-SA')}</td>
                          </tr>
                        );
                      })}
                      {group.accounts.length === 0 && (
                        <tr><td colSpan={5} className="text-center text-gray-400 py-4">لا توجد حسابات</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-gray-800">إضافة حساب جديد</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">رمز الحساب</label>
                <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="input w-full" placeholder="مثال: 1100" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">اسم الحساب</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input w-full" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">النوع</label>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="input w-full">
                  {accountTypes.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الحساب الأب (اختياري)</label>
                <select value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })} className="input w-full">
                  <option value="">بدون حساب أب</option>
                  {parentAccounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
                <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  إضافة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
