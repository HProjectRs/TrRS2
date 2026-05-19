import { useState, useEffect } from 'react';
import { Monitor, Clock, ChefHat, CheckCircle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function KDS() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/pos/orders?status=preparing');
      const data = await res.json();
      if (data.success) setOrders(data.data || []);
    } catch (err) {
      toast.error('فشل تحميل الطلبات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 15000);
    return () => clearInterval(interval);
  }, []);

  const markReady = async (id) => {
    try {
      const res = await fetch(`/api/pos/orders/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ready' }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('تم تجهيز الطلب');
        fetchOrders();
      }
    } catch (err) {
      toast.error('فشل تحديث الطلب');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="p-6" dir="rtl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <Monitor className="w-6 h-6" /> شاشة المطبخ (KDS)
        </h1>
        <button onClick={fetchOrders} className="btn-secondary flex items-center gap-2 text-sm">
          <Clock className="w-4 h-4" /> تحديث
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <ChefHat className="w-16 h-16 mx-auto mb-4 opacity-50" />
          <p className="text-lg">لا توجد طلبات قيد التحضير</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {orders.map((order) => (
            <div key={order.id} className="bg-white rounded-xl shadow-md border border-amber-200 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                <span className="text-lg font-bold text-amber-700">#{order.order_number}</span>
                <span className="text-xs text-gray-400">{new Date(order.created_at).toLocaleTimeString('ar-DZ')}</span>
              </div>
              <div className="space-y-1">
                {order.items?.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="font-medium text-gray-700">{item.name || `صنف #${item.recipe_id}`}</span>
                    <span className="text-gray-500">x{item.quantity}</span>
                  </div>
                ))}
              </div>
              {order.notes && (
                <p className="text-xs text-amber-600 bg-amber-50 rounded p-2">{order.notes}</p>
              )}
              <button
                onClick={() => markReady(order.id)}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition flex items-center justify-center gap-1"
              >
                <CheckCircle className="w-4 h-4" /> تجهيز
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
