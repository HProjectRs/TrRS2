import { useState, useEffect } from 'react';
import {
  Calendar, Search, Clock, UserCheck, UserX, UserMinus,
  Loader2, Download, Plus, X, CheckCircle, AlertCircle, Clock4
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getAttendance, clockInOut, getEmployees } from '../../utils/api';

export default function AttendancePage() {
  const [attendance, setAttendance] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [clockForm, setClockForm] = useState({ employee_id: '', type: 'in', time: '' });
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [attRes, empRes] = await Promise.all([
        getAttendance({ date: date || undefined }),
        getEmployees(),
      ]);
      if (attRes.success) setAttendance(attRes.data || []);
      if (empRes.success) setEmployees(empRes.data || []);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [date]);

  const filtered = employeeFilter
    ? attendance.filter((a) => a.employee_id === Number(employeeFilter))
    : attendance;

  const today = attendance;
  const present = today.filter((a) => a.status === 'present').length;
  const absent = today.filter((a) => a.status === 'absent').length;
  const late = today.filter((a) => a.status === 'late').length;

  const handleClockSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await clockInOut({
        employee_id: Number(clockForm.employee_id),
        type: clockForm.type,
        time: clockForm.time || undefined,
        date,
      });
      if (res.success) {
        toast.success('تم تسجيل الحضور');
        setShowModal(false);
        setClockForm({ employee_id: '', type: 'in', time: '' });
        fetchData();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const formatTime = (t) => {
    if (!t) return '—';
    return new Date(t).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
  };

  const statusBadge = (status) => {
    const styles = {
      present: 'status-paid',
      absent: 'status-cancelled',
      late: 'status-pending',
    };
    const labels = {
      present: 'حاضر',
      absent: 'غائب',
      late: 'متأخر',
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
          <Calendar className="w-6 h-6 text-emerald-600" /> إدارة الحضور
        </h1>
        <div className="flex items-center gap-3">
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" /> تسجيل يدوي
          </button>
          <button onClick={fetchData} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" /> تصدير
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-lg bg-emerald-100">
            <UserCheck className="w-6 h-6 text-emerald-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">الحضور اليوم</p>
            <p className="text-2xl font-bold text-gray-800">{present}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-lg bg-red-100">
            <UserX className="w-6 h-6 text-red-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">الغياب</p>
            <p className="text-2xl font-bold text-gray-800">{absent}</p>
          </div>
        </div>
        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-lg bg-amber-100">
            <Clock4 className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500">المتأخرون</p>
            <p className="text-2xl font-bold text-gray-800">{late}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-gray-500" />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </div>
        <div className="flex items-center gap-2">
          <Search className="w-5 h-5 text-gray-500" />
          <select value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)} className="input">
            <option value="">جميع الموظفين</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.name}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>وقت الدخول</th>
                <th>وقت الخروج</th>
                <th>الوردية</th>
                <th>الحالة</th>
                <th>ساعات العمل</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td className="font-medium">{a.employee_name || a.employee?.name || '—'}</td>
                  <td>{formatTime(a.clock_in)}</td>
                  <td>{formatTime(a.clock_out)}</td>
                  <td>{a.shift || '—'}</td>
                  <td>{statusBadge(a.status)}</td>
                  <td>{a.work_hours != null ? `${Number(a.work_hours).toFixed(1)} س` : '—'}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="text-center text-gray-400 py-8">لا توجد سجلات حضور</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-gray-800">تسجيل حضور/انصراف</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleClockSubmit} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الموظف</label>
                <select required value={clockForm.employee_id} onChange={(e) => setClockForm({ ...clockForm, employee_id: e.target.value })} className="input w-full">
                  <option value="">اختر الموظف</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">النوع</label>
                <select value={clockForm.type} onChange={(e) => setClockForm({ ...clockForm, type: e.target.value })} className="input w-full">
                  <option value="in">تسجيل دخول</option>
                  <option value="out">تسجيل خروج</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الوقت (اختياري)</label>
                <input type="time" value={clockForm.time} onChange={(e) => setClockForm({ ...clockForm, time: e.target.value })} className="input w-full" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
                <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  تسجيل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
