import { useState, useEffect } from 'react';
import {
  Plus, X, Loader2, Search, Filter, Truck, Send, CheckCircle, XCircle,
  FileText, Package
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getSuppliers, getPurchaseOrders, createPurchaseOrder,
  updatePurchaseOrderStatus, receivePurchaseOrder
} from '../../utils/api';

const statuses = [
  { value: 'draft', label: 'مسودة' },
  { value: 'sent', label: 'مرسل' },
  { value: 'partial', label: 'جزئي' },
  { value: 'received', label: 'مستلم' },
  { value: 'cancelled', label: 'ملغي' },
];

export default function PurchaseOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [supplierFilter, setSupplierFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [receiveOrder, setReceiveOrder] = useState(null);
  const [receiveItems, setReceiveItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    supplier_id: '',
    notes: '',
    items: [{ item_name: '', quantity: '', unit_price: '' }],
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [oRes, sRes] = await Promise.all([
        getPurchaseOrders(supplierFilter || undefined),
        getSuppliers(),
      ]);
      if (oRes.success) setOrders(oRes.data || []);
      if (sRes.success) setSuppliers(sRes.data || []);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [supplierFilter]);

  const filtered = statusFilter
    ? orders.filter((o) => o.status === statusFilter)
    : orders;

  const statusBadge = (status) => {
    const styles = {
      draft: 'bg-gray-100 text-gray-600',
      sent: 'status-pending',
      partial: 'bg-amber-100 text-amber-700',
      received: 'status-paid',
      cancelled: 'status-cancelled',
    };
    const label = statuses.find((s) => s.value === status)?.label || status;
    return (
      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${styles[status] || ''}`}>
        {label}
      </span>
    );
  };

  const addItem = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { item_name: '', quantity: '', unit_price: '' }],
    }));
  };

  const removeItem = (idx) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const updateItem = (idx, field, value) => {
    setForm((prev) => {
      const items = [...prev.items];
      items[idx] = { ...items[idx], [field]: value };
      return { ...prev, items };
    });
  };

  const formTotal = form.items.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.unit_price) || 0), 0);

  const handleCreate = async (e, status) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createPurchaseOrder({
        supplier_id: Number(form.supplier_id),
        notes: form.notes,
        status,
        items: form.items.map((i) => ({
          item_name: i.item_name,
          quantity: Number(i.quantity) || 1,
          unit_price: Number(i.unit_price) || 0,
        })),
      });
      if (res.success) {
        toast.success(status === 'draft' ? 'تم إنشاء أمر الشراء كمسودة' : 'تم إرسال أمر الشراء');
        setShowModal(false);
        setForm({ supplier_id: '', notes: '', items: [{ item_name: '', quantity: '', unit_price: '' }] });
        fetchData();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const openReceive = async (order) => {
    setReceiveOrder(order);
    setReceiveItems((order.items || []).map((i) => ({
      ...i,
      received_quantity: i.quantity,
    })));
    setShowReceiveModal(true);
  };

  const handleReceiveSubmit = async (e) => {
    e.preventDefault();
    if (!receiveOrder) return;
    setSaving(true);
    try {
      const res = await receivePurchaseOrder(receiveOrder.id, {
        items: receiveItems.map((i) => ({
          item_name: i.item_name,
          ordered_quantity: i.quantity,
          received_quantity: Number(i.received_quantity) || 0,
        })),
      });
      if (res.success) {
        toast.success('تم استلام الأمر');
        setShowReceiveModal(false);
        setReceiveOrder(null);
        fetchData();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (order, newStatus) => {
    try {
      const res = await updatePurchaseOrderStatus(order.id, newStatus);
      if (res.success) {
        toast.success('تم تغيير الحالة');
        fetchData();
      }
    } catch (err) {}
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <FileText className="w-6 h-6 text-emerald-600" /> أوامر الشراء
        </h1>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> أمر شراء جديد
        </button>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Search className="w-5 h-5 text-gray-500" />
          <select value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)} className="input">
            <option value="">جميع الموردين</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.company_name}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-gray-500" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input">
            <option value="">جميع الحالات</option>
            {statuses.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>رقم الأمر</th>
                <th>المورد</th>
                <th>الحالة</th>
                <th>المبلغ الإجمالي</th>
                <th>التاريخ</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => (
                <tr key={order.id}>
                  <td className="font-mono text-sm font-medium">#{order.id}</td>
                  <td>{order.supplier_name || order.supplier?.company_name || '—'}</td>
                  <td>{statusBadge(order.status)}</td>
                  <td className="font-medium">{Number(order.total || 0).toLocaleString('ar-SA')} ر.س</td>
                  <td>{order.created_at ? new Date(order.created_at).toLocaleDateString('ar-SA') : '—'}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      {(order.status === 'draft') && (
                        <>
                          <button onClick={() => handleStatusChange(order, 'sent')} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="إرسال">
                            <Send className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleStatusChange(order, 'cancelled')} className="p-1.5 text-red-600 hover:bg-red-50 rounded" title="إلغاء">
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {(order.status === 'sent' || order.status === 'partial') && (
                        <button onClick={() => openReceive(order)} className="btn-primary text-xs py-1 px-2 flex items-center gap-1">
                          <Package className="w-3 h-3" /> استلام
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="text-center text-gray-400 py-8">لا توجد أوامر شراء</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-gray-800">أمر شراء جديد</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={(e) => handleCreate(e, 'draft')} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">المورد</label>
                <select required value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} className="input w-full">
                  <option value="">اختر المورد</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.company_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ملاحظات</label>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input w-full" rows={2} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-gray-700">الأصناف</label>
                  <button type="button" onClick={addItem} className="text-sm text-emerald-600 hover:text-emerald-700 font-medium">+ إضافة صنف</button>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-gray-500">
                      <th className="text-right p-2">الصنف</th>
                      <th className="text-right p-2">الكمية</th>
                      <th className="text-right p-2">سعر الوحدة</th>
                      <th className="text-right p-2">المجموع</th>
                      <th className="p-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="p-1">
                          <input required value={item.item_name} onChange={(e) => updateItem(idx, 'item_name', e.target.value)} className="input w-full text-sm" placeholder="اسم الصنف" />
                        </td>
                        <td className="p-1">
                          <input type="number" required value={item.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} className="input w-20 text-sm" min="1" />
                        </td>
                        <td className="p-1">
                          <input type="number" required value={item.unit_price} onChange={(e) => updateItem(idx, 'unit_price', e.target.value)} className="input w-24 text-sm" min="0" step="0.01" />
                        </td>
                        <td className="p-1 font-medium">
                          {((Number(item.quantity) || 0) * (Number(item.unit_price) || 0)).toLocaleString('ar-SA')}
                        </td>
                        <td className="p-1">
                          {form.items.length > 1 && (
                            <button type="button" onClick={() => removeItem(idx)} className="text-red-500 hover:text-red-700 p-1">
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex justify-end p-2 text-sm font-bold text-gray-800">
                  الإجمالي: {formTotal.toLocaleString('ar-SA')} ر.س
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
                <button type="submit" disabled={saving} className="btn-secondary flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  حفظ كمسودة
                </button>
                <button type="button" disabled={saving} onClick={(e) => handleCreate(e, 'sent')} className="btn-primary flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <Send className="w-4 h-4" /> إرسال
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showReceiveModal && receiveOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowReceiveModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-gray-800">استلام الأمر #{receiveOrder.id}</h2>
              <button onClick={() => setShowReceiveModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleReceiveSubmit} className="p-4 space-y-4">
              <p className="text-sm text-gray-500">أدخل الكميات المستلمة فعلياً</p>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-gray-500">
                    <th className="text-right p-2">الصنف</th>
                    <th className="text-right p-2">الكمية المطلوبة</th>
                    <th className="text-right p-2">الكمية المستلمة</th>
                  </tr>
                </thead>
                <tbody>
                  {receiveItems.map((item, idx) => (
                    <tr key={idx}>
                      <td className="p-2 font-medium">{item.item_name}</td>
                      <td className="p-2">{item.quantity}</td>
                      <td className="p-2">
                        <input type="number" value={item.received_quantity} onChange={(e) => {
                          const items = [...receiveItems];
                          items[idx] = { ...items[idx], received_quantity: Number(e.target.value) };
                          setReceiveItems(items);
                        }} className="input w-24 text-sm" min="0" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowReceiveModal(false)} className="btn-secondary">إلغاء</button>
                <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <CheckCircle className="w-4 h-4" /> تأكيد الاستلام
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
