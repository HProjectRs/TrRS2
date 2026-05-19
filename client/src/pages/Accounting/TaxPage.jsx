import { useState, useEffect } from 'react';
import {
  Receipt, Plus, X, Loader2, CheckCircle, Clock, AlertTriangle,
  FileText, DollarSign
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getTaxRecords, createTaxRecord } from '../../utils/api';

const taxTypes = [
  { value: 'vat', label: 'ضريبة القيمة المضافة' },
  { value: 'income', label: 'ضريبة الدخل' },
  { value: 'corporate', label: 'ضريبة الشركات' },
  { value: 'withholding', label: 'ضريبة الخصم من المنبع' },
];

export default function TaxPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    period: '', tax_type: 'vat', taxable_amount: '', tax_amount: '',
    filing_date: '', status: 'unpaid',
  });

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const res = await getTaxRecords();
      if (res.success) setRecords(res.data || []);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRecords(); }, []);

  const totalLiability = records.reduce((s, r) => s + Number(r.tax_amount || 0), 0);
  const totalPaid = records.filter((r) => r.status === 'paid').reduce((s, r) => s + Number(r.tax_amount || 0), 0);
  const totalPending = totalLiability - totalPaid;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createTaxRecord({
        ...form,
        taxable_amount: Number(form.taxable_amount) || 0,
        tax_amount: Number(form.tax_amount) || 0,
      });
      if (res.success) {
        toast.success('تم إضافة سجل ضريبي');
        setShowModal(false);
        setForm({ period: '', tax_type: 'vat', taxable_amount: '', tax_amount: '', filing_date: '', status: 'unpaid' });
        fetchRecords();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const statusBadge = (status) => {
    const styles = {
      paid: 'status-paid',
      unpaid: 'status-pending',
      filed: 'bg-blue-100 text-blue-700',
    };
    const labels = {
      paid: 'مدفوع',
      unpaid: 'غير مدفوع',
      filed: 'مقدم',
    };
    return (
      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${styles[status] || ''}`}>
        {labels[status] || status}
      </span>
    );
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <Receipt className="w-6 h-6 text-emerald-600" /> الضرائب
        </h1>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة سجل ضريبي
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-lg bg-red-100">
            <DollarSign className="w-6 h-6 text-red-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">إجمالي الالتزامات</p>
            <p className="text-xl font-bold text-gray-800">{totalLiability.toLocaleString('ar-SA')} ر.س</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-lg bg-emerald-100">
            <CheckCircle className="w-6 h-6 text-emerald-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">المدفوع</p>
            <p className="text-xl font-bold text-emerald-700">{totalPaid.toLocaleString('ar-SA')} ر.س</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-lg bg-amber-100">
            <Clock className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">المعلق</p>
            <p className="text-xl font-bold text-amber-700">{totalPending.toLocaleString('ar-SA')} ر.س</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>الفترة</th>
                <th>نوع الضريبة</th>
                <th>المبلغ الخاضع</th>
                <th>مبلغ الضريبة</th>
                <th>الحالة</th>
                <th>تاريخ التقديم</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td>{r.period || '—'}</td>
                  <td>
                    <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700">
                      {taxTypes.find((t) => t.value === r.tax_type)?.label || r.tax_type}
                    </span>
                  </td>
                  <td className="font-mono" dir="ltr">{Number(r.taxable_amount || 0).toLocaleString('ar-SA')}</td>
                  <td className="font-mono font-medium" dir="ltr">{Number(r.tax_amount || 0).toLocaleString('ar-SA')}</td>
                  <td>{statusBadge(r.status)}</td>
                  <td>{r.filing_date ? new Date(r.filing_date).toLocaleDateString('ar-SA') : '—'}</td>
                </tr>
              ))}
              {records.length === 0 && (
                <tr><td colSpan={6} className="text-center text-gray-400 py-8">لا توجد سجلات ضريبية</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-gray-800">إضافة سجل ضريبي</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">الفترة</label>
                  <input required value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} className="input w-full" placeholder="مثال: 2025-01" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">نوع الضريبة</label>
                  <select value={form.tax_type} onChange={(e) => setForm({ ...form, tax_type: e.target.value })} className="input w-full">
                    {taxTypes.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">المبلغ الخاضع للضريبة</label>
                  <input type="number" required value={form.taxable_amount} onChange={(e) => setForm({ ...form, taxable_amount: e.target.value })} className="input w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">مبلغ الضريبة</label>
                  <input type="number" required value={form.tax_amount} onChange={(e) => setForm({ ...form, tax_amount: e.target.value })} className="input w-full" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">تاريخ التقديم</label>
                  <input type="date" value={form.filing_date} onChange={(e) => setForm({ ...form, filing_date: e.target.value })} className="input w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">الحالة</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input w-full">
                    <option value="unpaid">غير مدفوع</option>
                    <option value="paid">مدفوع</option>
                    <option value="filed">مقدم</option>
                  </select>
                </div>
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
