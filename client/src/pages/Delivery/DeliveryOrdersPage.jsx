import { useState, useEffect } from 'react';
import {
  Package, Search, X, UserCheck, ChevronDown, ChevronUp,
  Loader2, RefreshCw, Filter, Calendar, Phone, MapPin,
  Clock, CheckCircle, AlertCircle, Send
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getDeliveryOrders, getDrivers, assignDriver,
  updateDeliveryStatus, getDeliveryTracking
} from '../../utils/api';
import api from '../../utils/api';

const statusFlow = ['جديد', 'قبل', 'جاري التوصيل', 'تم التوصيل'];
const statusColors = {
  'جديد': 'bg-blue-100 text-blue-700',
  'قبل': 'bg-amber-100 text-amber-700',
  'جاري التوصيل': 'bg-purple-100 text-purple-700',
  'تم التوصيل': 'bg-emerald-100 text-emerald-700',
};
const statusApiMap = {
  'جديد': 'new', 'قبل': 'accepted', 'جاري التوصيل': 'in_transit', 'تم التوصيل': 'delivered'
};
const statusReverseMap = {
  new: 'جديد', accepted: 'قبل', in_transit: 'جاري التوصيل', delivered: 'تم التوصيل'
};

export default function DeliveryOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [tracking, setTracking] = useState(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignOrderId, setAssignOrderId] = useState(null);
  const [selectedDriver, setSelectedDriver] = useState('');

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await getDeliveryOrders();
      if (res.success) {
        let list = (res.data || []).map((o) => ({
          ...o,
          status_label: statusReverseMap[o.status] || o.status || 'جديد'
        }));
        if (filterStatus) list = list.filter((o) => o.status_label === filterStatus);
        if (dateFrom) list = list.filter((o) => o.created_at && new Date(o.created_at) >= new Date(dateFrom));
        if (dateTo) list = list.filter((o) => o.created_at && new Date(o.created_at) <= new Date(dateTo + 'T23:59:59'));
        setOrders(list);
      } else toast.error(res.error || 'حدث خطأ');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchDrivers = async () => {
    try {
      const res = await getDrivers();
      if (res.success) setDrivers(res.data || []);
    } catch (err) { /* silent */ }
  };

  useEffect(() => {
    fetchOrders();
    fetchDrivers();
  }, []);

  useEffect(() => { fetchOrders(); }, [filterStatus, dateFrom, dateTo]);

  const handleStatusUpdate = async (id, newStatus) => {
    try {
      const apiStatus = statusApiMap[newStatus];
      const res = await updateDeliveryStatus(id, apiStatus);
      if (res.success) {
        toast.success(`تم تحديث الحالة إلى ${newStatus}`);
        fetchOrders();
      }
    } catch (err) { /* handled */ }
  };

  const handleAssignDriver = async () => {
    if (!assignOrderId || !selectedDriver) {
      toast.error('اختر السائق');
      return;
    }
    try {
      const res = await assignDriver(assignOrderId, selectedDriver);
      if (res.success) {
        toast.success('تم تعيين السائق');
        setShowAssignModal(false);
        setAssignOrderId(null);
        setSelectedDriver('');
        fetchOrders();
      }
    } catch (err) { /* handled */ }
  };

  const expandOrder = async (id) => {
    if (expandedId === id) { setExpandedId(null); setTracking(null); return; }
    setExpandedId(id);
    try {
      const res = await getDeliveryTracking(id);
      if (res.success) setTracking(res.data);
      else setTracking(null);
    } catch (err) {
      setTracking(null);
    }
  };

  const currentStatusIndex = (statusLabel) => statusFlow.indexOf(statusLabel);

  return (
    <div className="p-6 space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">طلبات التوصيل</h1>
        <button onClick={fetchOrders} className="btn-secondary flex items-center gap-2">
          <RefreshCw className="w-4 h-4" /> تحديث
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 shadow-sm border">
          <Filter className="w-4 h-4 text-gray-400" />
          <select className="text-sm border-0 bg-transparent focus:ring-0" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">جميع الحالات</option>
            {statusFlow.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 shadow-sm border">
          <Calendar className="w-4 h-4 text-gray-400" />
          <input type="date" className="text-sm border-0 bg-transparent focus:ring-0" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <span className="text-gray-400">—</span>
          <input type="date" className="text-sm border-0 bg-transparent focus:ring-0" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>العميل</th>
                <th>العنوان</th>
                <th>السائق</th>
                <th>المنطقة</th>
                <th>رسوم التوصيل</th>
                <th>الحالة</th>
                <th>وقت التسليم</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr><td colSpan={9} className="text-center text-gray-400 py-8">لا توجد طلبات توصيل</td></tr>
              ) : orders.map((o) => (
                <>
                  <tr key={o.id} className="cursor-pointer hover:bg-gray-50" onClick={() => expandOrder(o.id)}>
                    <td className="font-medium">#{o.id}</td>
                    <td>{o.customer_name || '—'}</td>
                    <td className="max-w-[150px] truncate">{o.address || '—'}</td>
                    <td>{o.driver_name || '—'}</td>
                    <td>{o.zone_name || '—'}</td>
                    <td>{Number(o.delivery_fee || 0).toFixed(2)} د.ج</td>
                    <td>
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[o.status_label] || statusColors['جديد']}`}>
                        {o.status_label}
                      </span>
                    </td>
                    <td className="text-gray-500">
                      {o.delivered_at ? new Date(o.delivered_at).toLocaleDateString('ar-SA') : '—'}
                    </td>
                    <td>
                      {expandedId === o.id ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </td>
                  </tr>
                  {expandedId === o.id && (
                    <tr key={`${o.id}-detail`}>
                      <td colSpan={9} className="p-4 bg-gray-50">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                          <div className="space-y-3">
                            <h4 className="font-semibold text-gray-800 text-sm">تتبع الطلب</h4>
                            <div className="bg-white rounded-lg p-4">
                              <div className="space-y-3">
                                {statusFlow.map((s, i) => {
                                  const idx = currentStatusIndex(o.status_label);
                                  const done = i <= idx;
                                  return (
                                    <div key={s} className="flex items-center gap-3">
                                      <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                                        done ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-400'
                                      }`}>
                                        {done ? <CheckCircle className="w-4 h-4" /> : <div className="w-2 h-2 rounded-full bg-gray-300" />}
                                      </div>
                                      <span className={`text-sm ${done ? 'text-gray-800 font-medium' : 'text-gray-400'}`}>{s}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                          <div className="space-y-3">
                            <h4 className="font-semibold text-gray-800 text-sm">معلومات التوصيل</h4>
                            <div className="bg-white rounded-lg p-4 space-y-2 text-sm">
                              <p className="flex items-center gap-2"><MapPin className="w-4 h-4 text-gray-400" /> {o.address || '—'}</p>
                              <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-gray-400" /> {o.customer_phone || '—'}</p>
                              <p className="flex items-center gap-2"><Clock className="w-4 h-4 text-gray-400" /> {o.created_at ? new Date(o.created_at).toLocaleString('ar-SA') : '—'}</p>
                              {o.notes && <p className="text-amber-600 bg-amber-50 p-2 rounded mt-2">ملاحظات: {o.notes}</p>}
                            </div>
                            {tracking && (
                              <div className="bg-white rounded-lg p-4 text-sm">
                                <h5 className="font-medium text-gray-700 mb-2">موقع السائق</h5>
                                <p className="text-gray-500">
                                  {tracking.lat && tracking.lng
                                    ? `${tracking.lat}, ${tracking.lng}`
                                    : 'لا توجد معلومات موقع'}
                                </p>
                              </div>
                            )}
                          </div>
                          <div className="space-y-3">
                            <h4 className="font-semibold text-gray-800 text-sm">إجراءات</h4>
                            <div className="bg-white rounded-lg p-4 space-y-3">
                              <div className="flex flex-wrap gap-2">
                                {statusFlow.map((s) => {
                                  const idx = currentStatusIndex(o.status_label);
                                  const i = currentStatusIndex(s);
                                  if (i <= idx || i > idx + 1) return null;
                                  return (
                                    <button
                                      key={s}
                                      onClick={() => handleStatusUpdate(o.id, s)}
                                      className="text-xs px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
                                    >
                                      {s}
                                    </button>
                                  );
                                })}
                                {o.status_label !== 'تم التوصيل' && (
                                  <button
                                    onClick={() => { setAssignOrderId(o.id); setSelectedDriver(o.driver_id || ''); setShowAssignModal(true); }}
                                    className="text-xs px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors flex items-center gap-1"
                                  >
                                    <UserCheck className="w-3 h-3" /> تعيين سائق
                                  </button>
                                )}
                              </div>
                              <button
                                onClick={async () => {
                                  try {
                                    const res = await api.post(`/delivery/orders/${o.id}/notify`);
                                    if (res.data.success) toast.success('تم إرسال الإشعار للعميل');
                                  } catch (err) { /* handled */ }
                                }}
                                className="text-xs px-3 py-1.5 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 transition-colors flex items-center gap-1 w-fit"
                              >
                                <Send className="w-3 h-3" /> إشعار العميل
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAssignModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowAssignModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-800">تعيين سائق للطلب #{assignOrderId}</h2>
              <button onClick={() => setShowAssignModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">اختر السائق</label>
                <select className="input-field" value={selectedDriver} onChange={(e) => setSelectedDriver(e.target.value)}>
                  <option value="">-- اختر سائق --</option>
                  {drivers.filter((d) => d.is_active !== false).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} - {d.status === 'available' || d.status === 'متفرغ' ? 'متفرغ' : d.status === 'busy' || d.status === 'مشغول' ? 'مشغول' : 'غير متصل'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={handleAssignDriver} className="btn-primary flex-1">تعيين</button>
                <button onClick={() => setShowAssignModal(false)} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
