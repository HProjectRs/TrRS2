import { useState, useEffect } from 'react';
import { AlertTriangle, Calendar, ShoppingCart, Loader2, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { getLowStockAlerts, getExpiringAlerts } from '../../utils/api';

export default function AlertsPage() {
  const [activeTab, setActiveTab] = useState('low-stock');
  const [lowStockItems, setLowStockItems] = useState([]);
  const [expiringItems, setExpiringItems] = useState([]);
  const [expiryDays, setExpiryDays] = useState(7);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'low-stock') {
        const res = await getLowStockAlerts();
        if (res.success) setLowStockItems(res.data || []);
        else toast.error(res.error || 'فشل في تحميل التنبيهات');
      } else {
        const res = await getExpiringAlerts(expiryDays);
        if (res.success) setExpiringItems(res.data || []);
        else toast.error(res.error || 'فشل في تحميل التنبيهات');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeTab, expiryDays]);

  const handleCreateOrder = (item) => {
    const suggestedQty = Math.max(item.min_stock * 2 - item.current_stock, item.min_stock);
    toast.success(`تم اقتراح طلب ${suggestedQty} وحدة من ${item.name}`);
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">التنبيهات</h1>

      <div className="flex gap-4 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('low-stock')}
          className={`pb-3 px-4 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'low-stock'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <AlertTriangle className="w-4 h-4 inline ml-1" />
          مخزون منخفض
        </button>
        <button
          onClick={() => setActiveTab('expiring')}
          className={`pb-3 px-4 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'expiring'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <Calendar className="w-4 h-4 inline ml-1" />
          منتهي الصلاحية
        </button>
      </div>

      {activeTab === 'expiring' && (
        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-600">الأيام المتبقية:</label>
          <input
            type="number"
            min={1}
            value={expiryDays}
            onChange={(e) => setExpiryDays(Math.max(1, parseInt(e.target.value) || 7))}
            className="input-field w-20"
          />
          <span className="text-sm text-gray-500">يوم</span>
        </div>
      )}

      <div className="card">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          </div>
        ) : activeTab === 'low-stock' && lowStockItems.length === 0 ? (
          <div className="text-center py-12">
            <AlertTriangle className="w-12 h-12 text-green-400 mx-auto mb-3" />
            <p className="text-green-600 font-medium">جميع الأصناف متوفرة بكميات كافية</p>
          </div>
        ) : activeTab === 'expiring' && expiringItems.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="w-12 h-12 text-green-400 mx-auto mb-3" />
            <p className="text-green-600 font-medium">لا توجد أصناف قريبة من انتهاء الصلاحية</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>اسم الصنف</th>
                  <th>المخزون الحالي</th>
                  {activeTab === 'low-stock' && <th>الحد الأدنى</th>}
                  {activeTab === 'low-stock' && <th>الكمية المقترحة</th>}
                  {activeTab === 'expiring' && <th>تاريخ الصلاحية</th>}
                  {activeTab === 'expiring' && <th>الأيام المتبقية</th>}
                  <th>المورد</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {(activeTab === 'low-stock' ? lowStockItems : expiringItems).map((item) => (
                  <tr key={item.id} className={activeTab === 'expiring' && item.days_until_expiry <= 0 ? 'bg-red-50' : ''}>
                    <td className="font-medium">{item.name}</td>
                    <td className={item.current_stock <= 0 ? 'text-red-600 font-bold' : ''}>
                      {Number(item.current_stock).toFixed(1)}
                    </td>
                    {activeTab === 'low-stock' && <td>{Number(item.min_stock).toFixed(1)}</td>}
                    {activeTab === 'low-stock' && (
                      <td className="text-emerald-600 font-medium">
                        {Math.max(item.min_stock * 2 - item.current_stock, item.min_stock)}
                      </td>
                    )}
                    {activeTab === 'expiring' && (
                      <td>{item.expiry_date ? new Date(item.expiry_date).toLocaleDateString('ar-SA') : '—'}</td>
                    )}
                    {activeTab === 'expiring' && (
                      <td>
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                          item.days_until_expiry <= 0
                            ? 'bg-red-100 text-red-800'
                            : item.days_until_expiry <= 3
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-green-100 text-green-800'
                        }`}>
                          <Clock className="w-3 h-3" />
                          {item.days_until_expiry <= 0 ? 'منتهي' : `${item.days_until_expiry} يوم`}
                        </span>
                      </td>
                    )}
                    <td>{item.supplier || '—'}</td>
                    <td>
                      <button
                        onClick={() => handleCreateOrder(item)}
                        className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
                      >
                        <ShoppingCart className="w-3 h-3" /> طلب شراء
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
