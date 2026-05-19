import { useState, useEffect, useMemo } from 'react';
import { Plus, Download, Loader2, X, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { getTransactions, createTransaction } from '../../utils/api';

const TYPE_FILTERS = [
  { value: '', label: 'الكل' },
  { value: 'in', label: 'وارد' },
  { value: 'out', label: 'صادر' },
  { value: 'waste', label: 'هدر' },
  { value: 'transfer', label: 'تحويل' },
];

const TYPE_BADGES = {
  in: 'bg-green-100 text-green-800',
  out: 'bg-blue-100 text-blue-800',
  waste: 'bg-red-100 text-red-800',
  transfer: 'bg-amber-100 text-amber-800',
};

const TYPE_LABELS = {
  in: 'وارد',
  out: 'صادر',
  waste: 'هدر',
  transfer: 'تحويل',
};

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    type: 'in', item_name: '', quantity: 1,
    unit_cost: 0, reference: '', notes: '',
  });

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const res = await getTransactions({ type: typeFilter, start_date: startDate, end_date: endDate });
      if (res.success) setTransactions(res.data || []);
      else toast.error(res.error || 'فشل في تحميل المعاملات');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const handleSearch = () => {
    fetchTransactions();
  };

  const handleAdd = async () => {
    if (!form.item_name || form.quantity <= 0) {
      toast.error('الرجاء إدخال اسم الصنف والكمية');
      return;
    }
    setSaving(true);
    try {
      const res = await createTransaction(form);
      if (res.success) {
        toast.success('تمت إضافة المعاملة');
        setShowModal(false);
        setForm({ type: 'in', item_name: '', quantity: 1, unit_cost: 0, reference: '', notes: '' });
        fetchTransactions();
      } else {
        toast.error(res.error || 'فشل في الإضافة');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const exportCSV = () => {
    const headers = ['التاريخ', 'النوع', 'الصنف', 'الكمية', 'السعر', 'المرجع', 'ملاحظات', 'منشئ'];
    const rows = transactions.map((t) => [
      t.created_at ? new Date(t.created_at).toLocaleString('ar-SA') : '',
      TYPE_LABELS[t.type] || t.type,
      t.item_name || '',
      t.quantity,
      t.unit_cost ? Number(t.unit_cost).toFixed(2) : '',
      t.reference || '',
      t.notes || '',
      t.created_by || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `المعاملات_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('تم تصدير الملف');
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">معاملات المخزون</h1>
        <div className="flex gap-2">
          <button onClick={exportCSV} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" /> تصدير CSV
          </button>
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" /> إضافة معاملة
          </button>
        </div>
      </div>

      <div className="flex gap-4 flex-wrap items-center">
        <div className="flex gap-2 flex-wrap">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => { setTypeFilter(f.value); }}
              className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors ${
                typeFilter === f.value
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="input-field w-auto"
        />
        <span className="text-gray-400">إلى</span>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="input-field w-auto"
        />
        <button onClick={handleSearch} className="btn-secondary flex items-center gap-2">
          <Search className="w-4 h-4" /> بحث
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          </div>
        ) : transactions.length === 0 ? (
          <p className="text-gray-400 text-center py-12">لا توجد معاملات</p>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>النوع</th>
                  <th>الصنف</th>
                  <th>الكمية</th>
                  <th>السعر</th>
                  <th>المرجع</th>
                  <th>ملاحظات</th>
                  <th>منشئ</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="text-xs">{t.created_at ? new Date(t.created_at).toLocaleString('ar-SA') : '—'}</td>
                    <td>
                      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${TYPE_BADGES[t.type] || 'bg-gray-100 text-gray-600'}`}>
                        {TYPE_LABELS[t.type] || t.type}
                      </span>
                    </td>
                    <td className="font-medium">{t.item_name}</td>
                    <td>{Number(t.quantity).toFixed(1)}</td>
                    <td>{t.unit_cost ? `${Number(t.unit_cost).toFixed(2)} ر.س` : '—'}</td>
                    <td className="text-gray-500">{t.reference || '—'}</td>
                    <td className="text-gray-500 max-w-[150px] truncate">{t.notes || '—'}</td>
                    <td className="text-gray-500">{t.created_by || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="card w-full max-w-md mx-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-800">إضافة معاملة</h3>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm text-gray-600 mb-1">النوع</label>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="select-field">
                  {TYPE_FILTERS.filter((f) => f.value).map((f) => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">اسم الصنف</label>
                <input
                  value={form.item_name}
                  onChange={(e) => setForm({ ...form, item_name: e.target.value })}
                  className="input-field"
                  placeholder="أدخل اسم الصنف"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">الكمية</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">سعر الوحدة</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.unit_cost}
                    onChange={(e) => setForm({ ...form, unit_cost: Number(e.target.value) })}
                    className="input-field"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">المرجع</label>
                <input
                  value={form.reference}
                  onChange={(e) => setForm({ ...form, reference: e.target.value })}
                  className="input-field"
                  placeholder="رقم الفاتورة أو المرجع"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">ملاحظات</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="input-field resize-none h-20"
                />
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={handleAdd} disabled={saving} className="btn-primary flex-1">
                {saving ? 'جاري...' : 'إضافة'}
              </button>
              <button onClick={() => setShowModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
