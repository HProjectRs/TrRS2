import { useState, useEffect } from 'react';
import {
  Truck, Plus, X, Edit3, ToggleLeft, ToggleRight,
  Loader2, RefreshCw, Phone, MapPin, Calendar, Clock, CheckCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getDrivers, createDriver, updateDriverStatus } from '../../utils/api';
import api from '../../utils/api';

const statusColors = {
  متفرغ: 'bg-emerald-100 text-emerald-700',
  مشغول: 'bg-amber-100 text-amber-700',
  'غير متصل': 'bg-gray-100 text-gray-500',
};

const wageTypes = ['ثابت', 'بالنسبة', 'بالطلب'];

export default function DriversPage() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editDriver, setEditDriver] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [driverHistory, setDriverHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [form, setForm] = useState({
    name: '', phone: '', vehicle: '', plate_number: '',
    wage_type: 'ثابت', wage_amount: 0, is_active: true
  });

  const fetchDrivers = async () => {
    setLoading(true);
    try {
      const res = await getDrivers();
      if (res.success) {
        const mapped = (res.data || []).map((d) => ({
          ...d,
          status: d.status === 'available' ? 'متفرغ' : d.status === 'busy' ? 'مشغول' : d.status === 'offline' ? 'غير متصل' : d.status,
        }));
        setDrivers(mapped);
      } else toast.error(res.error || 'حدث خطأ');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDrivers(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name || !form.phone) { toast.error('الاسم والهاتف مطلوبان'); return; }
    try {
      const payload = { ...form };
      if (editDriver) {
        const res = await api.put(`/delivery/drivers/${editDriver.id}`, payload);
        if (res.data.success) toast.success('تم تحديث السائق');
      } else {
        const res = await createDriver(payload);
        if (res.success) toast.success('تم إضافة السائق');
      }
      setShowModal(false);
      setEditDriver(null);
      setForm({ name: '', phone: '', vehicle: '', plate_number: '', wage_type: 'ثابت', wage_amount: 0, is_active: true });
      fetchDrivers();
    } catch (err) { /* handled */ }
  };

  const toggleStatus = async (driver) => {
    const newStatus = driver.status === 'متفرغ' ? 'مشغول' : driver.status === 'مشغول' ? 'غير متصل' : 'متفرغ';
    const apiStatus = newStatus === 'متفرغ' ? 'available' : newStatus === 'مشغول' ? 'busy' : 'offline';
    try {
      const res = await updateDriverStatus(driver.id, apiStatus);
      if (res.success) {
        toast.success('تم تغيير الحالة');
        fetchDrivers();
      }
    } catch (err) { /* handled */ }
  };

  const toggleActive = async (driver) => {
    try {
      const res = await api.put(`/delivery/drivers/${driver.id}`, { is_active: !driver.is_active });
      if (res.data.success) {
        toast.success(driver.is_active ? 'تم تعطيل السائق' : 'تم تفعيل السائق');
        fetchDrivers();
      }
    } catch (err) { /* handled */ }
  };

  const openEdit = (driver) => {
    setEditDriver(driver);
    setForm({
      name: driver.name, phone: driver.phone, vehicle: driver.vehicle || '',
      plate_number: driver.plate_number || '',
      wage_type: driver.wage_type || 'ثابت',
      wage_amount: driver.wage_amount ?? 0,
      is_active: driver.is_active ?? true
    });
    setShowModal(true);
  };

  const expandDriver = async (id) => {
    if (expandedId === id) { setExpandedId(null); return; }
    setExpandedId(id);
    setHistoryLoading(true);
    try {
      const res = await api.get(`/delivery/drivers/${id}/history`);
      if (res.data.success) setDriverHistory(res.data.data || []);
      else setDriverHistory([]);
    } catch (err) {
      setDriverHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const todayCompleted = (driverId) => {
    if (!expandedId === driverId) return 0;
    const today = new Date().toDateString();
    return driverHistory.filter((h) => {
      const d = h.created_at ? new Date(h.created_at).toDateString() : null;
      return d === today && (h.status === 'تم التوصيل' || h.status === 'delivered');
    }).length;
  };

  return (
    <div className="p-6 space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">إدارة السائقين</h1>
        <div className="flex items-center gap-3">
          <button onClick={fetchDrivers} className="btn-secondary flex items-center gap-2">
            <RefreshCw className="w-4 h-4" /> تحديث
          </button>
          <button onClick={() => { setEditDriver(null); setForm({ name: '', phone: '', vehicle: '', plate_number: '', wage_type: 'ثابت', wage_amount: 0, is_active: true }); setShowModal(true); }} className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" /> إضافة سائق
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>الهاتف</th>
                <th>المركبة</th>
                <th>رقم اللوحة</th>
                <th>الحالة</th>
                <th>نوع الأجر</th>
                <th>قيمة الأجر</th>
                <th>توصيلات اليوم</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {drivers.length === 0 ? (
                <tr><td colSpan={9} className="text-center text-gray-400 py-8">لا يوجد سائقين</td></tr>
              ) : drivers.map((d) => (
                <>
                  <tr key={d.id} className="cursor-pointer hover:bg-gray-50" onClick={() => expandDriver(d.id)}>
                    <td className="font-medium flex items-center gap-2">
                      <Truck className="w-4 h-4 text-emerald-500" /> {d.name}
                    </td>
                    <td dir="ltr" className="text-left">{d.phone}</td>
                    <td>{d.vehicle || '—'}</td>
                    <td>{d.plate_number || '—'}</td>
                    <td>
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[d.status] || statusColors['غير متصل']}`}>
                        {d.status}
                      </span>
                    </td>
                    <td>{d.wage_type || '—'}</td>
                    <td>{Number(d.wage_amount || 0).toFixed(2)} د.ج</td>
                    <td>
                      <span className="font-bold text-emerald-600">{expandedId === d.id ? todayCompleted(d.id) : '—'}</span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => toggleStatus(d)} className="text-gray-400 hover:text-amber-600" title="تغيير الحالة">
                          <Clock className="w-4 h-4" />
                        </button>
                        <button onClick={() => toggleActive(d)} className="text-gray-400 hover:text-emerald-600">
                          {d.is_active ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                        </button>
                        <button onClick={() => openEdit(d)} className="text-gray-400 hover:text-emerald-600">
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expandedId === d.id && (
                    <tr key={`${d.id}-hist`}>
                      <td colSpan={9} className="p-4 bg-gray-50">
                        {historyLoading ? (
                          <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-emerald-600" /></div>
                        ) : driverHistory.length === 0 ? (
                          <p className="text-gray-400 text-sm text-center py-4">لا توجد توصيلات سابقة</p>
                        ) : (
                          <div className="space-y-2 max-h-48 overflow-y-auto">
                            {driverHistory.map((h) => (
                              <div key={h.id} className="flex items-center justify-between p-2 bg-white rounded-lg text-sm">
                                <span className="font-medium">طلب #{h.order_id}</span>
                                <span className="text-gray-500">{h.customer_name || '—'}</span>
                                <span className="text-gray-500">{h.address || '—'}</span>
                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                  h.status === 'delivered' || h.status === 'تم التوصيل' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'
                                }`}>{h.status === 'delivered' ? 'تم التوصيل' : h.status}</span>
                                <span className="text-gray-400">{h.created_at ? new Date(h.created_at).toLocaleDateString('ar-SA') : '—'}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-800">{editDriver ? 'تعديل بيانات السائق' : 'إضافة سائق جديد'}</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><label className="label">الاسم</label><input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div><label className="label">رقم الهاتف</label><input className="input-field" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="label">المركبة</label><input className="input-field" value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })} placeholder="مثال: سيارة / دراجة نارية" /></div>
                <div><label className="label">رقم اللوحة</label><input className="input-field" value={form.plate_number} onChange={(e) => setForm({ ...form, plate_number: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">نوع الأجر</label>
                  <select className="input-field" value={form.wage_type} onChange={(e) => setForm({ ...form, wage_type: e.target.value })}>
                    {wageTypes.map((w) => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
                <div><label className="label">قيمة الأجر</label><input className="input-field" type="number" min="0" step="0.01" value={form.wage_amount} onChange={(e) => setForm({ ...form, wage_amount: Number(e.target.value) })} /></div>
              </div>
              <div className="flex items-center gap-3">
                <label className="label mb-0">نشط</label>
                <button type="button" onClick={() => setForm({ ...form, is_active: !form.is_active })} className={`relative w-12 h-6 rounded-full transition-colors ${form.is_active ? 'bg-emerald-500' : 'bg-gray-300'}`}>
                  <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.is_active ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1">حفظ</button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
