import { useState, useEffect } from 'react';
import {
  Plus, Phone, Bell, X as XIcon, Users, Clock,
  Loader2, X, UserPlus, ListOrdered
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getWaitlist, addToWaitlist, removeFromWaitlist, notifyWaitlist } from '../../utils/api';

const emptyForm = {
  customer_name: '', phone: '', guests: 2, notes: '',
};

export default function WaitlistPage() {
  const [waitlist, setWaitlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchWaitlist = async () => {
    setLoading(true);
    try {
      const res = await getWaitlist();
      if (res.success) setWaitlist(res.data || []);
      else toast.error(res.error || 'فشل تحميل قائمة الانتظار');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWaitlist();
  }, []);

  const handleAdd = async () => {
    if (!form.customer_name || !form.phone) {
      toast.error('اسم العميل والهاتف مطلوبان');
      return;
    }
    setSaving(true);
    try {
      const res = await addToWaitlist({ ...form, guests: Number(form.guests) });
      if (res.success) {
        toast.success('تمت الإضافة إلى قائمة الانتظار');
        setShowModal(false);
        setForm(emptyForm);
        fetchWaitlist();
      } else toast.error(res.error || 'فشل الإضافة');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id) => {
    if (!confirm('هل أنت متأكد من إزالة هذا العميل من قائمة الانتظار؟')) return;
    try {
      const res = await removeFromWaitlist(id);
      if (res.success) { toast.success('تمت الإزالة'); fetchWaitlist(); }
      else toast.error(res.error || 'فشل الإزالة');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleNotify = async (id) => {
    try {
      const res = await notifyWaitlist(id);
      if (res.success) toast.success('تم إرسال الإشعار');
      else toast.error(res.error || 'فشل إرسال الإشعار');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-800">قائمة الانتظار</h1>
          <span className="flex items-center gap-1 px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-sm font-medium">
            <ListOrdered className="w-4 h-4" />
            {waitlist.length}
          </span>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة إلى الانتظار
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          </div>
        ) : waitlist.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-400">قائمة الانتظار فارغة</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>اسم العميل</th>
                  <th>الهاتف</th>
                  <th>عدد الأشخاص</th>
                  <th>وقت الطلب</th>
                  <th>الحالة</th>
                  <th>ملاحظات</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {waitlist.map((entry) => (
                  <tr key={entry.id}>
                    <td className="font-medium">{entry.customer_name}</td>
                    <td dir="ltr" className="text-left">{entry.phone}</td>
                    <td>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3 text-gray-400" /> {entry.guests}
                      </span>
                    </td>
                    <td className="text-xs">
                      {entry.created_at ? new Date(entry.created_at).toLocaleString('ar-SA') : '—'}
                    </td>
                    <td>
                      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                        entry.status === 'waiting'
                          ? 'bg-amber-100 text-amber-800'
                          : entry.status === 'notified'
                          ? 'bg-blue-100 text-blue-800'
                          : entry.status === 'seated'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-600'
                      }`}>
                        {entry.status === 'waiting' ? 'بانتظار' : ''}
                        {entry.status === 'notified' ? 'تم الإشعار' : ''}
                        {entry.status === 'seated' ? 'تم الجلوس' : ''}
                        {entry.status === 'cancelled' ? 'ملغي' : ''}
                      </span>
                    </td>
                    <td className="text-gray-500 max-w-[120px] truncate">{entry.notes || '—'}</td>
                    <td>
                      <div className="flex gap-1">
                        {entry.status === 'waiting' && (
                          <button
                            onClick={() => handleNotify(entry.id)}
                            className="p-1.5 hover:bg-blue-100 rounded text-blue-600"
                            title="إشعار"
                          >
                            <Bell className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleRemove(entry.id)}
                          className="p-1.5 hover:bg-red-100 rounded text-red-600"
                          title="إزالة"
                        >
                          <XIcon className="w-4 h-4" />
                        </button>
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
              <h3 className="text-lg font-bold text-gray-800">إضافة إلى قائمة الانتظار</h3>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">اسم العميل</label>
                  <input
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    className="input-field"
                    placeholder="اسم العميل"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">رقم الهاتف</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field ltr-input"
                    placeholder="05xxxxxxxx"
                    dir="ltr"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">عدد الأشخاص</label>
                <input
                  type="number"
                  min={1}
                  value={form.guests}
                  onChange={(e) => setForm({ ...form, guests: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">ملاحظات</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="input-field resize-none h-16"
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
