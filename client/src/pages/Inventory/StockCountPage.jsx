import { useState, useEffect } from 'react';
import { ClipboardCheck, History, Loader2, Save, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { getInventory, createStockCount, getStockCountHistory } from '../../utils/api';

export default function StockCountPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const res = await getInventory();
      if (res.success) {
        const data = res.data || [];
        setItems(data);
        const init = {};
        data.forEach((item) => { init[item.id] = ''; });
        setCounts(init);
      } else toast.error(res.error || 'فشل تحميل المخزون');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const handleSubmit = async () => {
    const data = items
      .filter((item) => counts[item.id] !== '' && counts[item.id] !== null)
      .map((item) => ({
        item_id: item.id,
        item_name: item.name,
        expected_qty: item.current_stock,
        actual_qty: parseFloat(counts[item.id]) || 0,
      }));
    if (data.length === 0) {
      toast.error('الرجاء إدخال الكميات الفعلية');
      return;
    }
    setSubmitting(true);
    try {
      const res = await createStockCount({ counts: data });
      if (res.success) {
        toast.success('تم تسجيل الجرد');
        fetchItems();
      } else {
        toast.error(res.error || 'فشل في تسجيل الجرد');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await getStockCountHistory();
      if (res.success) setHistory(res.data || []);
      else toast.error(res.error || 'فشل تحميل سجل الجرد');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setHistoryLoading(false);
    }
  };

  const openHistory = () => {
    setShowHistory(true);
    loadHistory();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">جرد المخزون</h1>
        <button onClick={openHistory} className="btn-secondary flex items-center gap-2">
          <History className="w-4 h-4" /> سجل الجرد
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          </div>
        ) : items.length === 0 ? (
          <p className="text-gray-400 text-center py-12">لا توجد أصناف للجرد</p>
        ) : (
          <>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>اسم الصنف</th>
                    <th>الوحدة</th>
                    <th>الكمية المتوقعة</th>
                    <th>الكمية الفعلية</th>
                    <th>الفرق</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const actual = parseFloat(counts[item.id]) || 0;
                    const expected = Number(item.current_stock);
                    const variance = actual - expected;
                    return (
                      <tr key={item.id}>
                        <td className="font-medium">{item.name}</td>
                        <td>{item.unit}</td>
                        <td>{expected.toFixed(1)}</td>
                        <td>
                          <input
                            type="number"
                            step="0.1"
                            value={counts[item.id] ?? ''}
                            onChange={(e) => setCounts({ ...counts, [item.id]: e.target.value })}
                            className="input-field w-24"
                            placeholder="الكمية"
                          />
                        </td>
                        <td className={variance !== 0 ? 'text-amber-600 font-medium' : 'text-gray-500'}>
                          {counts[item.id] !== '' && counts[item.id] !== null
                            ? `${variance > 0 ? '+' : ''}${variance.toFixed(1)}`
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex justify-center mt-6">
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="btn-primary flex items-center gap-2 px-8"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                تسجيل الجرد
              </button>
            </div>
          </>
        )}
      </div>

      {showHistory && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="card w-full max-w-3xl mx-4 max-h-[80vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-800">سجل الجرد</h3>
              <button onClick={() => setShowHistory(false)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            {historyLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              </div>
            ) : history.length === 0 ? (
              <p className="text-gray-400 text-center py-8">لا توجد جردات سابقة</p>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>التاريخ</th>
                      <th>الصنف</th>
                      <th>متوقع</th>
                      <th>فعلي</th>
                      <th>الفرق</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((entry) => {
                      const variance = Number(entry.actual_qty) - Number(entry.expected_qty);
                      return (
                        <tr key={entry.id} className={Math.abs(variance) > 0.01 ? 'bg-amber-50' : ''}>
                          <td className="text-xs">
                            {entry.created_at ? new Date(entry.created_at).toLocaleString('ar-SA') : '—'}
                          </td>
                          <td className="font-medium">{entry.item_name}</td>
                          <td>{Number(entry.expected_qty).toFixed(1)}</td>
                          <td>{Number(entry.actual_qty).toFixed(1)}</td>
                          <td className={Math.abs(variance) > 0.01 ? 'text-amber-600 font-medium' : ''}>
                            {variance > 0 ? '+' : ''}{variance.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
