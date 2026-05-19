import { useState, useEffect } from 'react';
import {
  MapPin, Plus, X, Edit3, ToggleLeft, ToggleRight,
  Loader2, RefreshCw, Clock, DollarSign
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getDeliveryZones, createDeliveryZone } from '../../utils/api';
import api from '../../utils/api';

export default function DeliveryZonesPage() {
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editZone, setEditZone] = useState(null);
  const [form, setForm] = useState({
    name: '', delivery_fee: 0, min_order: 0, estimated_time: 30, is_active: true
  });

  const fetchZones = async () => {
    setLoading(true);
    try {
      const res = await getDeliveryZones();
      if (res.success) setZones(res.data || []);
      else toast.error(res.error || 'حدث خطأ');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchZones(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name) { toast.error('اسم المنطقة مطلوب'); return; }
    try {
      if (editZone) {
        const res = await api.put(`/delivery/zones/${editZone.id}`, form);
        if (res.data.success) toast.success('تم تحديث المنطقة');
      } else {
        const res = await createDeliveryZone(form);
        if (res.success) toast.success('تم إضافة المنطقة');
      }
      setShowModal(false);
      setEditZone(null);
      setForm({ name: '', delivery_fee: 0, min_order: 0, estimated_time: 30, is_active: true });
      fetchZones();
    } catch (err) { /* handled */ }
  };

  const toggleActive = async (zone) => {
    try {
      const res = await api.put(`/delivery/zones/${zone.id}`, { is_active: !zone.is_active });
      if (res.data.success) {
        toast.success(zone.is_active ? 'تم تعطيل المنطقة' : 'تم تفعيل المنطقة');
        fetchZones();
      }
    } catch (err) { /* handled */ }
  };

  const openEdit = (zone) => {
    setEditZone(zone);
    setForm({
      name: zone.name, delivery_fee: zone.delivery_fee ?? 0,
      min_order: zone.min_order ?? 0, estimated_time: zone.estimated_time ?? 30,
      is_active: zone.is_active ?? true
    });
    setShowModal(true);
  };

  const gridZones = [
    { x: 15, y: 20, label: 'المركز' },
    { x: 45, y: 15, label: 'الشمال' },
    { x: 40, y: 55, label: 'الجنوب' },
    { x: 10, y: 50, label: 'الشرق' },
    { x: 75, y: 35, label: 'الغرب' },
  ];

  return (
    <div className="p-6 space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">مناطق التوصيل</h1>
        <div className="flex items-center gap-3">
          <button onClick={fetchZones} className="btn-secondary flex items-center gap-2">
            <RefreshCw className="w-4 h-4" /> تحديث
          </button>
          <button onClick={() => { setEditZone(null); setForm({ name: '', delivery_fee: 0, min_order: 0, estimated_time: 30, is_active: true }); setShowModal(true); }} className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" /> إضافة منطقة
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          {loading ? (
            <div className="flex items-center justify-center h-64"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>اسم المنطقة</th>
                    <th>رسوم التوصيل</th>
                    <th>الحد الأدنى للطلب</th>
                    <th>الوقت التقديري</th>
                    <th>الحالة</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {zones.length === 0 ? (
                    <tr><td colSpan={6} className="text-center text-gray-400 py-8">لا توجد مناطق</td></tr>
                  ) : zones.map((z) => (
                    <tr key={z.id}>
                      <td className="font-medium flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-emerald-500" /> {z.name}
                      </td>
                      <td>{Number(z.delivery_fee || 0).toFixed(2)} د.ج</td>
                      <td>{Number(z.min_order || 0).toFixed(2)} د.ج</td>
                      <td className="text-gray-500">{z.estimated_time || 30} دقيقة</td>
                      <td>
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          z.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                        }`}>
                          {z.is_active ? 'نشط' : 'غير نشط'}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <button onClick={() => toggleActive(z)} className="text-gray-400 hover:text-emerald-600">
                            {z.is_active ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                          </button>
                          <button onClick={() => openEdit(z)} className="text-gray-400 hover:text-emerald-600">
                            <Edit3 className="w-4 h-4" />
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

        <div className="card lg:col-span-1">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-emerald-500" /> خريطة المناطق
          </h2>
          <div className="relative bg-gray-100 rounded-xl h-80 overflow-hidden border-2 border-dashed border-gray-300">
            <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="border border-gray-200/50" />
              ))}
            </div>
            {gridZones.map((g, i) => (
              <div
                key={i}
                className="absolute bg-emerald-500 text-white text-xs font-medium px-3 py-1.5 rounded-full shadow-lg animate-pulse flex items-center gap-1"
                style={{ left: `${g.x}%`, top: `${g.y}%` }}
              >
                <MapPin className="w-3 h-3" /> {g.label}
              </div>
            ))}
            <div className="absolute bottom-3 left-3 right-3 text-center">
              <span className="text-xs text-gray-400 bg-white/80 px-3 py-1 rounded-full">
                {zones.length} منطقة توصيل
              </span>
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-800">{editZone ? 'تعديل المنطقة' : 'إضافة منطقة جديدة'}</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div><label className="label">اسم المنطقة</label><input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="label">رسوم التوصيل (د.ج)</label><input className="input-field" type="number" min="0" step="0.01" value={form.delivery_fee} onChange={(e) => setForm({ ...form, delivery_fee: Number(e.target.value) })} /></div>
                <div><label className="label">الحد الأدنى للطلب (د.ج)</label><input className="input-field" type="number" min="0" step="0.01" value={form.min_order} onChange={(e) => setForm({ ...form, min_order: Number(e.target.value) })} /></div>
              </div>
              <div><label className="label">الوقت التقديري (دقيقة)</label><input className="input-field" type="number" min="1" value={form.estimated_time} onChange={(e) => setForm({ ...form, estimated_time: Number(e.target.value) })} /></div>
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
