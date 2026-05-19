import { useState, useEffect } from 'react';
import {
  CalendarDays, CheckCircle, XCircle, Plus, X, Loader2, Clock, Ban
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getLeaveRequests, createLeaveRequest, approveLeave, rejectLeave
} from '../../utils/api';

const leaveTypes = [
  { value: 'annual', label: 'سنوي' },
  { value: 'sick', label: 'مرضي' },
  { value: 'emergency', label: 'طارئ' },
];

export default function LeavePage() {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('pending');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    employee_id: '', type: 'annual', start_date: '', end_date: '', notes: '',
  });
  const [employees, setEmployees] = useState([]);

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const res = await getLeaveRequests();
      if (res.success) setLeaves(res.data || []);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const { getEmployees } = await import('../../utils/api');
      const res = await getEmployees();
      if (res.success) setEmployees(res.data || []);
    } catch (err) {}
  };

  useEffect(() => { fetchLeaves(); fetchEmployees(); }, []);

  const pendingLeaves = leaves.filter((l) => l.status === 'pending');
  const displayed = tab === 'pending' ? pendingLeaves : leaves;

  const daysDiff = (start, end) => {
    if (!start || !end) return 0;
    const s = new Date(start), e = new Date(end);
    return Math.max(1, Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1);
  };

  const handleApprove = async (id) => {
    try {
      const res = await approveLeave(id);
      if (res.success) { toast.success('تم الموافقة'); fetchLeaves(); }
    } catch (err) {}
  };

  const handleReject = async (id) => {
    try {
      const res = await rejectLeave(id);
      if (res.success) { toast.success('تم الرفض'); fetchLeaves(); }
    } catch (err) {}
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createLeaveRequest(form);
      if (res.success) {
        toast.success('تم تقديم طلب الإجازة');
        setShowModal(false);
        setForm({ employee_id: '', type: 'annual', start_date: '', end_date: '', notes: '' });
        fetchLeaves();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const statusBadge = (status) => {
    const styles = {
      pending: 'status-pending',
      approved: 'status-paid',
      rejected: 'status-cancelled',
    };
    const labels = {
      pending: 'معلق',
      approved: 'تمت الموافقة',
      rejected: 'مرفوض',
    };
    return (
      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${styles[status] || ''}`}>
        {labels[status] || status}
      </span>
    );
  };

  const typeLabel = (type) => {
    const t = leaveTypes.find((lt) => lt.value === type);
    return t ? t.label : type;
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <CalendarDays className="w-6 h-6 text-emerald-600" /> إجازات الموظفين
        </h1>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> طلب إجازة
        </button>
      </div>

      <div className="flex gap-2 border-b">
        <button
          onClick={() => setTab('pending')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition ${tab === 'pending' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
        >
          الطلبات المعلقة
          {pendingLeaves.length > 0 && (
            <span className="mr-2 bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full text-xs">{pendingLeaves.length}</span>
          )}
        </button>
        <button
          onClick={() => setTab('all')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition ${tab === 'all' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
        >
          جميع الطلبات
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>النوع</th>
                <th>تاريخ البداية</th>
                <th>تاريخ النهاية</th>
                <th>عدد الأيام</th>
                <th>الحالة</th>
                <th>ملاحظات</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {displayed.map((l) => (
                <tr key={l.id}>
                  <td className="font-medium">{l.employee_name || l.employee?.name || '—'}</td>
                  <td>{typeLabel(l.type)}</td>
                  <td>{l.start_date ? new Date(l.start_date).toLocaleDateString('ar-SA') : '—'}</td>
                  <td>{l.end_date ? new Date(l.end_date).toLocaleDateString('ar-SA') : '—'}</td>
                  <td>{daysDiff(l.start_date, l.end_date)}</td>
                  <td>{statusBadge(l.status)}</td>
                  <td className="max-w-[150px] truncate">{l.notes || '—'}</td>
                  <td>
                    {l.status === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleApprove(l.id)} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded" title="موافقة">
                          <CheckCircle className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleReject(l.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded" title="رفض">
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {displayed.length === 0 && (
                <tr><td colSpan={8} className="text-center text-gray-400 py-8">لا توجد طلبات إجازة</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-gray-800">طلب إجازة جديد</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الموظف</label>
                <select required value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} className="input w-full">
                  <option value="">اختر الموظف</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">النوع</label>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="input w-full">
                  {leaveTypes.map((lt) => (
                    <option key={lt.value} value={lt.value}>{lt.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">تاريخ البداية</label>
                  <input required type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="input w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">تاريخ النهاية</label>
                  <input required type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="input w-full" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ملاحظات</label>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input w-full" rows={3} />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
                <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  تقديم الطلب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
