import { useState, useEffect, useMemo } from 'react';
import {
  Eye, CreditCard, XCircle, RefreshCw, Search,
  ChevronDown, ChevronUp, Loader2, Filter
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getOrders, processPayment, cancelOrder } from '../../utils/api';

const STATUS_FILTERS = [
  { value: '', label: 'الكل' },
  { value: 'pending', label: 'قيد الانتظار' },
  { value: 'preparing', label: 'قيد التحضير' },
  { value: 'completed', label: 'مكتمل' },
  { value: 'paid', label: 'مدفوع' },
  { value: 'cancelled', label: 'ملغي' },
];

const STATUS_BADGES = {
  pending: 'status-pending',
  preparing: 'status-preparing',
  completed: 'status-paid',
  paid: 'status-paid',
  cancelled: 'status-cancelled',
};

const STATUS_LABELS = {
  pending: 'قيد الانتظار',
  preparing: 'قيد التحضير',
  completed: 'مكتمل',
  paid: 'مدفوع',
  cancelled: 'ملغي',
};

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [cancelDialog, setCancelDialog] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await getOrders();
      if (res.success) setOrders(res.data || []);
      else toast.error(res.error || 'فشل في تحميل الطلبات');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const filteredOrders = useMemo(() => {
    let items = orders;
    if (statusFilter) items = items.filter((o) => o.status === statusFilter);
    if (dateFilter) {
      items = items.filter((o) => {
        const d = o.created_at ? o.created_at.split('T')[0] : '';
        return d === dateFilter;
      });
    }
    return items;
  }, [orders, statusFilter, dateFilter]);

  const handlePay = async (orderId) => {
    setSubmitting(true);
    try {
      const res = await processPayment(orderId, { method: 'cash' });
      if (res.success) {
        toast.success('تم الدفع بنجاح');
        fetchOrders();
      } else {
        toast.error(res.error || 'فشل في معالجة الدفع');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelDialog) return;
    setSubmitting(true);
    try {
      const res = await cancelOrder(cancelDialog, cancelReason);
      if (res.success) {
        toast.success('تم إلغاء الطلب');
        setCancelDialog(null);
        setCancelReason('');
        fetchOrders();
      } else {
        toast.error(res.error || 'فشل في إلغاء الطلب');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">إدارة الطلبات</h1>
        <button onClick={fetchOrders} className="btn-secondary flex items-center gap-2">
          <RefreshCw className="w-4 h-4" /> تحديث
        </button>
      </div>

      <div className="flex gap-4 flex-wrap">
        <div className="relative">
          <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="select-field pr-10"
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="input-field w-auto"
        />
      </div>

      <div className="card">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <p className="text-gray-400 text-center py-12">لا توجد طلبات</p>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>رقم الطلب</th>
                  <th>الطاولة</th>
                  <th>النوع</th>
                  <th>الحالة</th>
                  <th>المبلغ</th>
                  <th>وقت الطلب</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <>
                    <tr
                      key={order.id}
                      className="cursor-pointer"
                      onClick={() => setExpandedId(expandedId === order.id ? null : order.id)}
                    >
                      <td className="font-medium">#{order.id}</td>
                      <td>{order.table_number || '—'}</td>
                      <td>
                        {order.order_type === 'dine-in' ? 'داخلي' : ''}
                        {order.order_type === 'takeaway' ? 'تيك أواي' : ''}
                        {order.order_type === 'delivery' ? 'توصيل' : ''}
                      </td>
                      <td>
                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${STATUS_BADGES[order.status] || ''}`}>
                          {STATUS_LABELS[order.status] || order.status}
                        </span>
                      </td>
                      <td>{Number(order.total).toFixed(2)} ر.س</td>
                      <td className="text-gray-500">
                        {order.created_at ? new Date(order.created_at).toLocaleString('ar-SA') : '—'}
                      </td>
                      <td>
                        <div className="flex gap-2">
                          <button
                            className="p-1.5 hover:bg-blue-100 rounded text-blue-600"
                            title="عرض"
                            onClick={(e) => { e.stopPropagation(); toast.success(`عرض الطلب #${order.id}`); }}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {(order.status === 'pending' || order.status === 'preparing') && (
                            <button
                              className="p-1.5 hover:bg-green-100 rounded text-green-600"
                              title="دفع"
                              disabled={submitting}
                              onClick={(e) => { e.stopPropagation(); handlePay(order.id); }}
                            >
                              <CreditCard className="w-4 h-4" />
                            </button>
                          )}
                          {(order.status === 'pending') && (
                            <button
                              className="p-1.5 hover:bg-red-100 rounded text-red-600"
                              title="إلغاء"
                              onClick={(e) => { e.stopPropagation(); setCancelDialog(order.id); }}
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expandedId === order.id && (
                      <tr key={`${order.id}-details`}>
                        <td colSpan={7} className="bg-gray-50 px-6 py-4">
                          <div className="flex items-center gap-2 mb-2">
                            <ChevronUp className="w-4 h-4 text-gray-400" />
                            <span className="text-sm font-medium text-gray-600">الأصناف:</span>
                          </div>
                          {order.items && order.items.length > 0 ? (
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="border-b border-gray-200">
                                  <th className="text-right py-1 px-2">الصنف</th>
                                  <th className="text-right py-1 px-2">الكمية</th>
                                  <th className="text-right py-1 px-2">السعر</th>
                                  <th className="text-right py-1 px-2">المجموع</th>
                                </tr>
                              </thead>
                              <tbody>
                                {order.items.map((item, idx) => (
                                  <tr key={idx}>
                                    <td className="py-1 px-2">{item.name || item.menu_item_name}</td>
                                    <td className="py-1 px-2">{item.quantity}</td>
                                    <td className="py-1 px-2">{Number(item.price).toFixed(2)} ر.س</td>
                                    <td className="py-1 px-2">{(item.quantity * item.price).toFixed(2)} ر.س</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          ) : (
                            <p className="text-gray-400 text-sm">لا توجد أصناف</p>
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
      </div>

      {cancelDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="card w-96 mx-4 space-y-4">
            <h3 className="text-lg font-bold text-gray-800">إلغاء الطلب #{cancelDialog}</h3>
            <div>
              <label className="block text-sm text-gray-600 mb-1">سبب الإلغاء</label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="input-field resize-none h-24"
                placeholder="اذكر سبب الإلغاء..."
              />
            </div>
            <div className="flex gap-3">
              <button onClick={handleCancel} disabled={submitting} className="btn-danger flex-1">
                {submitting ? 'جاري...' : 'تأكيد الإلغاء'}
              </button>
              <button onClick={() => { setCancelDialog(null); setCancelReason(''); }} className="btn-secondary flex-1">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
