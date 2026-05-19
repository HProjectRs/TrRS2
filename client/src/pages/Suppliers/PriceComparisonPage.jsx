import { useState, useEffect } from 'react';
import {
  Scale, Loader2, Search, Star, TrendingUp, CheckCircle, Package
} from 'lucide-react';
import toast from 'react-hot-toast';
import { compareSupplierPrices } from '../../utils/api';

export default function PriceComparisonPage() {
  const [comparisons, setComparisons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await compareSupplierPrices();
      if (res.success) setComparisons(res.data || []);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const items = comparisons.map((c) => ({
    name: c.item_name || c.name,
    suppliers: c.suppliers || [],
  }));

  const selectedData = items.find((i) => i.name === selectedItem);
  const currentSuppliers = selectedData?.suppliers || [];

  const maxPrice = Math.max(...currentSuppliers.map((s) => Number(s.price || 0)), 1);
  const bestSupplier = currentSuppliers.length > 0
    ? currentSuppliers.reduce((best, s) => (Number(s.price || Infinity) < Number(best.price || Infinity) ? s : best), currentSuppliers[0])
    : null;

  const renderStars = (val) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Star key={i} className={`w-3 h-3 ${i <= Math.round(val || 0) ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}`} />
      );
    }
    return stars;
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <Scale className="w-6 h-6 text-emerald-600" /> مقارنة الأسعار
        </h1>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-gray-400">
          <Scale className="w-12 h-12 mb-3" />
          <p>لا توجد بيانات مقارنة</p>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <Search className="w-5 h-5 text-gray-500" />
            <select value={selectedItem} onChange={(e) => setSelectedItem(e.target.value)} className="input flex-1 max-w-md">
              <option value="">اختر صنف للمقارنة</option>
              {items.map((i) => (
                <option key={i.name} value={i.name}>{i.name}</option>
              ))}
            </select>
          </div>

          {selectedItem && currentSuppliers.length > 0 && (
            <>
              {bestSupplier && (
                <div className="card bg-emerald-50 border border-emerald-200 flex items-center gap-4">
                  <div className="p-3 rounded-lg bg-emerald-100">
                    <CheckCircle className="w-8 h-8 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-sm text-emerald-600 font-medium">أفضل مورد موصى به</p>
                    <p className="text-xl font-bold text-gray-800">{bestSupplier.supplier_name}</p>
                    <p className="text-sm text-gray-600">
                      السعر: {Number(bestSupplier.price || 0).toLocaleString('ar-SA')} ر.س | التقييم: {bestSupplier.quality || '—'}
                    </p>
                  </div>
                </div>
              )}

              <div className="card">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-bold text-gray-800">{selectedItem}</h2>
                  <span className="text-sm text-gray-500">{currentSuppliers.length} مورد</span>
                </div>

                <div className="table-container mb-6">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>المورد</th>
                        <th>السعر</th>
                        <th>الجودة</th>
                        <th>آخر طلب</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentSuppliers.map((s, idx) => (
                        <tr key={idx} className={s.supplier_name === bestSupplier?.supplier_name ? 'bg-emerald-50' : ''}>
                          <td className="font-medium">
                            {s.supplier_name}
                            {s.supplier_name === bestSupplier?.supplier_name && (
                              <span className="mr-2 text-xs text-emerald-600 font-bold">★ الأفضل</span>
                            )}
                          </td>
                          <td className="font-mono font-bold" dir="ltr">
                            {Number(s.price || 0).toLocaleString('ar-SA')}
                          </td>
                          <td>
                            <div className="flex items-center gap-1">{renderStars(s.quality)}</div>
                          </td>
                          <td className="text-gray-500 text-sm">
                            {s.last_order_date ? new Date(s.last_order_date).toLocaleDateString('ar-SA') : '—'}
                          </td>
                          <td>
                            <div className="w-24 bg-gray-100 rounded-full h-2">
                              <div
                                className="bg-emerald-500 h-2 rounded-full transition-all"
                                style={{ width: `${(Number(s.price || 0) / maxPrice) * 100}%` }}
                              />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-2">
                  <h3 className="font-semibold text-gray-700 mb-2">مقارنة الأسعار</h3>
                  {currentSuppliers.map((s, idx) => {
                    const pct = (Number(s.price || 0) / maxPrice) * 100;
                    return (
                      <div key={idx} className="flex items-center gap-3">
                        <span className="text-sm text-gray-600 w-32 truncate">{s.supplier_name}</span>
                        <div className="flex-1 bg-gray-100 rounded-full h-6 relative">
                          <div
                            className={`h-6 rounded-full transition-all ${s.supplier_name === bestSupplier?.supplier_name ? 'bg-emerald-500' : 'bg-blue-400'}`}
                            style={{ width: `${pct}%` }}
                          />
                          <span className="absolute inset-0 flex items-center px-2 text-xs text-white font-medium" dir="ltr">
                            {Number(s.price || 0).toLocaleString('ar-SA')} ر.س
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {selectedItem && currentSuppliers.length === 0 && (
            <div className="flex flex-col items-center justify-center h-32 text-gray-400">
              <Package className="w-8 h-8 mb-2" />
              <p>لا يوجد موردون لهذا الصنف</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
