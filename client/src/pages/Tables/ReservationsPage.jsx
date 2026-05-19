import { useState, useEffect } from 'react';
import {
  Plus, Calendar, Clock, Users, Phone, User,
  Check, XCircle, Loader2, X, Bell
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getReservations, createReservation,
  updateReservation, cancelReservation, getTables
} from '../../utils/api';

const STATUS_BADGES = {
  confirmed: 'bg-green-100 text-green-800',
  pending: 'bg-amber-100 text-amber-800',
  cancelled: 'bg-red-100 text-red-800',
  completed: 'bg-blue-100 text-blue-800',
};

const STATUS_LABELS = {
  confirmed: 'مؤكد',
  pending: 'قيد الانتظار',
  cancelled: 'ملغي',
  completed: 'مكتمل',
};

const emptyForm = {
  customer_name: '', phone: '', date: new Date().toISOString().split('T')[0],
  time: '20:00', guests: 2, table_id: '', notes: '', reminder: false,
};

export default function ReservationsPage() {
  const [reservations, setReservations] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [resRes, tablesRes] = await Promise.all([
        getReservations(selectedDate),
        getTables(),
      ]);
      if (resRes.success) setReservations(resRes.data || []);
      if (tablesRes.success) setTables(tablesRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedDate]);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...emptyForm, date: selectedDate });
    setShowModal(true);
  };

  const openEdit = (res) => {
    setEditing(res);
    setForm({
      customer_name: res.customer_name || '',
      phone: res.phone || '',
      date: res.date ? res.date.split('T')[0] : selectedDate,
      time: res.time || '20:00',
      guests: res.guests || 2,
      table_id: res.table_id?.toString() || '',
      notes: res.notes || '',
      reminder: res.reminder || false,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.customer_name || !form.phone) {
      toast.error('اسم العميل والهاتف مطلوبان');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        guests: Number(form.guests),
        table_id: form.table_id || null,
      };
      let res;
      if (editing) res = await updateReservation(editing.id, payload);
      else res = await createReservation(payload);
      if (res.success) {
        toast.success(editing ? 'تم التحديث' : 'تمت الإضافة');
        setShowModal(false);
        fetchData();
      } else toast.error(res.error || 'فشل الحفظ');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (id) => {
    if (!confirm('هل أنت متأكد من إلغاء الحجز؟')) return;
    try {
      const res = await cancelReservation(id);
      if (res.success) { toast.success('تم الإلغاء'); fetchData(); }
      else toast.error(res.error || 'فشل الإلغاء');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleConfirm = async (id) => {
    try {
      const res = await updateReservation(id, { status: 'confirmed' });
      if (res.success) { toast.success('تم تأكيد الحجز'); fetchData(); }
      else toast.error(res.error || 'فشل التأكيد');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const today = new Date().toISOString().split('T')[0];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">الحجوزات</h1>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة حجز
        </button>
      </div>

      <div className="flex items-center gap-3">
        <Calendar className="w-5 h-5 text-gray-400" />
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="input-field w-auto"
          min={today}
        />
        <span className="text-sm text-gray-500">
          عدد الحجوزات: {reservations.length}
        </span>
      </div>

      <div className="card">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          </div>
        ) : reservations.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-400">لا توجد حجوزات لهذا التاريخ</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>العميل</th>
                  <th>الهاتف</th>
                  <th>الوقت</th>
                  <th>عدد الأشخاص</th>
                  <th>الطاولة</th>
                  <th>الحالة</th>
                  <th>ملاحظات</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((res) => (
                  <tr key={res.id}>
                    <td className="font-medium">{res.customer_name}</td>
                    <td dir="ltr" className="text-left">{res.phone}</td>
                    <td>{res.time}</td>
                    <td>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3 text-gray-400" /> {res.guests}
                      </span>
                    </td>
                    <td>{res.table_number ? `طاولة ${res.table_number}` : '—'}</td>
                    <td>
                      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${STATUS_BADGES[res.status] || 'bg-gray-100'}`}>
                        {STATUS_LABELS[res.status] || res.status}
                      </span>
                    </td>
                    <td className="text-gray-500 max-w-[120px] truncate">{res.notes || '—'}</td>
                    <td>
                      <div className="flex gap-1">
                        {res.status === 'pending' && (
                          <button onClick={() => handleConfirm(res.id)} className="p-1.5 hover:bg-green-100 rounded text-green-600" title="تأكيد">
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        <button onClick={() => openEdit(res)} className="p-1.5 hover:bg-blue-100 rounded text-blue-600" title="تعديل">
                          <User className="w-4 h-4" />
                        </button>
                        {(res.status === 'pending' || res.status === 'confirmed') && (
                          <button onClick={() => handleCancel(res.id)} className="p-1.5 hover:bg-red-100 rounded text-red-600" title="إلغاء">
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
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
              <h3 className="text-lg font-bold text-gray-800">{editing ? 'تعديل حجز' : 'إضافة حجز'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">اسم العميل</label>
                  <input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className="input-field" placeholder="اسم العميل" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">رقم الهاتف</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field ltr-input" placeholder="05xxxxxxxx" dir="ltr" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">التاريخ</label>
                  <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="input-field" min={today} />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">الوقت</label>
                  <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className="input-field" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">عدد الأشخاص</label>
                  <input type="number" min={1} value={form.guests} onChange={(e) => setForm({ ...form, guests: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">الطاولة</label>
                  <select value={form.table_id} onChange={(e) => setForm({ ...form, table_id: e.target.value })} className="select-field">
                    <option value="">بدون طاولة</option>
                    {tables.filter((t) => t.status === 'free').map((t) => (
                      <option key={t.id} value={t.id}>طاولة {t.table_number} ({t.capacity} أشخاص)</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">ملاحظات</label>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field resize-none h-16" />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="reminder"
                  checked={form.reminder}
                  onChange={(e) => setForm({ ...form, reminder: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 rounded border-gray-300"
                />
                <label htmlFor="reminder" className="text-sm text-gray-600 flex items-center gap-1">
                  <Bell className="w-4 h-4" /> تذكير تلقائي
                </label>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={handleSave} disabled={saving} className="btn-primary flex-1">
                {saving ? 'جاري...' : editing ? 'تحديث' : 'إضافة'}
              </button>
              <button onClick={() => setShowModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
