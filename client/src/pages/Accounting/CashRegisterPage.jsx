import { useState, useEffect } from 'react';
import {
  DollarSign, X, Loader2, History, TrendingUp, TrendingDown,
  Clock, CheckCircle, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getCashRegisters, openRegister, closeRegister } from '../../utils/api';

export default function CashRegisterPage() {
  const [registers, setRegisters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [openForm, setOpenForm] = useState({ starting_cash: '' });
  const [closeForm, setCloseForm] = useState({ register_id: '', actual_amount: '', notes: '' });

  const fetchRegisters = async () => {
    setLoading(true);
    try {
      const res = await getCashRegisters();
      if (res.success) setRegisters(res.data || []);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRegisters(); }, []);

  const current = registers.find((r) => r.status === 'open') || null;
  const closed = registers.filter((r) => r.status === 'closed');

  const handleOpen = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await openRegister({ starting_cash: Number(openForm.starting_cash) || 0 });
      if (res.success) {
        toast.success('تم فتح الخزنة');
        setShowOpenModal(false);
        setOpenForm({ starting_cash: '' });
        fetchRegisters();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const handleClose = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await closeRegister(closeForm.register_id, {
        actual_amount: Number(closeForm.actual_amount) || 0,
        notes: closeForm.notes,
      });
      if (res.success) {
        toast.success('تم إغلاق الخزنة');
        setShowCloseModal(false);
        setCloseForm({ register_id: '', actual_amount: '', notes: '' });
        fetchRegisters();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const openCloseForm = () => {
    if (!current) return;
    setCloseForm({
      register_id: current.id,
      actual_amount: '',
      notes: '',
    });
    setShowCloseModal(true);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <DollarSign className="w-6 h-6 text-emerald-600" /> إدارة الخزنة
        </h1>
        <div className="flex items-center gap-3">
          {!current ? (
            <button onClick={() => setShowOpenModal(true)} className="btn-primary flex items-center gap-2">
              <Clock className="w-4 h-4" /> فتح الخزنة
            </button>
          ) : (
            <button onClick={openCloseForm} className="bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" /> إغلاق الخزنة
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <>
          {current && (
            <div className="card bg-emerald-50 border border-emerald-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-lg bg-emerald-100">
                    <DollarSign className="w-8 h-8 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-sm text-emerald-600 font-medium">الخزنة مفتوحة</p>
                    <p className="text-2xl font-bold text-gray-800">
                      {Number(current.current_cash || current.starting_cash || 0).toLocaleString('ar-SA')} ر.س
                    </p>
                    <p className="text-xs text-gray-500">
                      فتحت في {current.opened_at ? new Date(current.opened_at).toLocaleString('ar-SA') : '—'}
                    </p>
                  </div>
                </div>
                <div className="text-left">
                  <p className="text-sm text-gray-500">رصيد البداية</p>
                  <p className="font-bold">{Number(current.starting_cash || 0).toLocaleString('ar-SA')} ر.س</p>
                  <p className="text-sm text-gray-500 mt-1">المبيعات النقدية</p>
                  <p className="font-bold text-emerald-700">
                    {Number((current.current_cash || 0) - (current.starting_cash || 0)).toLocaleString('ar-SA')} ر.س
                  </p>
                </div>
              </div>
            </div>
          )}

          {!current && !loading && (
            <div className="card bg-gray-50 text-center py-8">
              <DollarSign className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">الخزنة مغلقة حالياً</p>
            </div>
          )}

          <div className="card">
            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
              <History className="w-5 h-5 text-gray-500" /> سجل الإغلاقات
            </h2>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>رصيد البداية</th>
                    <th>متوقع</th>
                    <th>الفعلي</th>
                    <th>الفارق</th>
                  </tr>
                </thead>
                <tbody>
                  {closed.map((r) => {
                    const variance = (r.actual_amount || 0) - (r.expected_amount || r.current_cash || 0);
                    return (
                      <tr key={r.id}>
                        <td>{r.closed_at ? new Date(r.closed_at).toLocaleString('ar-SA') : '—'}</td>
                        <td>{Number(r.starting_cash || 0).toLocaleString('ar-SA')}</td>
                        <td>{Number(r.expected_amount || r.current_cash || 0).toLocaleString('ar-SA')}</td>
                        <td>{Number(r.actual_amount || 0).toLocaleString('ar-SA')}</td>
                        <td>
                          <span className={`inline-flex items-center gap-1 font-medium ${variance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {variance >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                            {Math.abs(variance).toLocaleString('ar-SA')}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {closed.length === 0 && (
                    <tr><td colSpan={5} className="text-center text-gray-400 py-8">لا توجد سجلات إغلاق</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {showOpenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowOpenModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-gray-800">فتح الخزنة</h2>
              <button onClick={() => setShowOpenModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleOpen} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">رصيد البداية</label>
                <input type="number" required value={openForm.starting_cash} onChange={(e) => setOpenForm({ starting_cash: e.target.value })} className="input w-full" placeholder="0" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowOpenModal(false)} className="btn-secondary">إلغاء</button>
                <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  فتح
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCloseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowCloseModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-gray-800">إغلاق الخزنة</h2>
              <button onClick={() => setShowCloseModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleClose} className="p-4 space-y-4">
              <div className="p-3 bg-blue-50 rounded-lg text-sm">
                <p className="text-gray-600">المبلغ المتوقع: <strong className="text-gray-800">{Number(current?.current_cash || 0).toLocaleString('ar-SA')} ر.س</strong></p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">المبلغ الفعلي</label>
                <input type="number" required value={closeForm.actual_amount} onChange={(e) => setCloseForm({ ...closeForm, actual_amount: e.target.value })} className="input w-full" placeholder="0" />
              </div>
              {closeForm.actual_amount && (
                <div className={`p-3 rounded-lg text-sm ${Number(closeForm.actual_amount) >= (current?.current_cash || 0) ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                  الفارق: {Math.abs(Number(closeForm.actual_amount) - (current?.current_cash || 0)).toLocaleString('ar-SA')} ر.س
                  {Number(closeForm.actual_amount) >= (current?.current_cash || 0) ? ' (زائد)' : ' (ناقص)'}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ملاحظات</label>
                <textarea value={closeForm.notes} onChange={(e) => setCloseForm({ ...closeForm, notes: e.target.value })} className="input w-full" rows={2} />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCloseModal(false)} className="btn-secondary">إلغاء</button>
                <button type="submit" disabled={saving} className="bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700 flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  إغلاق
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
