import { useState, useEffect, useMemo } from 'react';
import {
  Plus, Search, Edit3, Trash2, PackagePlus,
  ChevronLeft, ChevronRight, Loader2, X, Minus, Plus as PlusIcon
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getInventory, createItem, updateItem, deleteItem, adjustStock
} from '../../utils/api';

const CATEGORIES = [
  { value: '', label: 'الكل' },
  { value: 'raw_material', label: 'مواد خام' },
  { value: 'semi_finished', label: 'مواد نصف مصنعة' },
  { value: 'packaging', label: 'تعبئة' },
  { value: 'drinks', label: 'مشروبات' },
  { value: 'cleaning', label: 'منظفات' },
];

const CATEGORY_LABELS = {
  raw_material: 'مواد خام',
  semi_finished: 'مواد نصف مصنعة',
  packaging: 'تعبئة',
  drinks: 'مشروبات',
  cleaning: 'منظفات',
};

const PAGE_SIZE = 10;

const emptyItem = {
  name: '', category: '', unit: 'قطعة', barcode: '',
  min_stock: 0, current_stock: 0, unit_cost: 0,
  supplier: '', expiry_date: '', storage_location: '',
};

export default function InventoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyItem);
  const [saving, setSaving] = useState(false);

  const [showAdjust, setShowAdjust] = useState(null);
  const [adjustType, setAdjustType] = useState('in');
  const [adjustQty, setAdjustQty] = useState(0);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const res = await getInventory();
      if (res.success) setItems(res.data || []);
      else toast.error(res.error || 'فشل في تحميل المخزون');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const filtered = useMemo(() => {
    let result = items;
    if (categoryFilter) result = result.filter((i) => i.category === categoryFilter);
    if (search) {
      const s = search.toLowerCase();
      result = result.filter((i) => i.name?.toLowerCase().includes(s) || i.barcode?.toLowerCase().includes(s));
    }
    return result;
  }, [items, categoryFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyItem);
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name || '',
      category: item.category || '',
      unit: item.unit || 'قطعة',
      barcode: item.barcode || '',
      min_stock: item.min_stock || 0,
      current_stock: item.current_stock || 0,
      unit_cost: item.unit_cost || 0,
      supplier: item.supplier || '',
      expiry_date: item.expiry_date ? item.expiry_date.split('T')[0] : '',
      storage_location: item.storage_location || '',
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.category) {
      toast.error('الاسم والفئة مطلوبان');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, min_stock: Number(form.min_stock), current_stock: Number(form.current_stock), unit_cost: Number(form.unit_cost) };
      let res;
      if (editing) {
        res = await updateItem(editing.id, payload);
      } else {
        res = await createItem(payload);
      }
      if (res.success) {
        toast.success(editing ? 'تم التحديث' : 'تمت الإضافة');
        setShowModal(false);
        fetchItems();
      } else {
        toast.error(res.error || 'فشل الحفظ');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('هل أنت متأكد من حذف هذا الصنف؟')) return;
    try {
      const res = await deleteItem(id);
      if (res.success) {
        toast.success('تم الحذف');
        fetchItems();
      } else {
        toast.error(res.error || 'فشل الحذف');
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAdjust = async () => {
    if (!adjustQty || adjustQty <= 0) {
      toast.error('الرجاء إدخال كمية صحيحة');
      return;
    }
    try {
      const res = await adjustStock(showAdjust.id, { type: adjustType, quantity: adjustQty });
      if (res.success) {
        toast.success('تم تعديل المخزون');
        setShowAdjust(null);
        setAdjustQty(0);
        fetchItems();
      } else {
        toast.error(res.error || 'فشل التعديل');
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  const getStockStatus = (item) => {
    if (item.current_stock <= 0) return { color: 'bg-red-100 text-red-800', label: 'نفذ' };
    if (item.current_stock <= item.min_stock) return { color: 'bg-amber-100 text-amber-800', label: 'منخفض' };
    return { color: 'bg-green-100 text-green-800', label: 'جيد' };
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">إدارة المخزون</h1>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة صنف
        </button>
      </div>

      <div className="flex gap-4 flex-wrap items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="بحث باسم أو باركود..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="input-field pr-10"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              onClick={() => { setCategoryFilter(cat.value); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors ${
                categoryFilter === cat.value
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          </div>
        ) : paged.length === 0 ? (
          <p className="text-gray-400 text-center py-12">لا توجد أصناف</p>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>الفئة</th>
                  <th>الوحدة</th>
                  <th>المخزون الحالي</th>
                  <th>الحد الأدنى</th>
                  <th>سعر الوحدة</th>
                  <th>صلاحية</th>
                  <th>الحالة</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((item) => {
                  const status = getStockStatus(item);
                  return (
                    <tr key={item.id}>
                      <td className="font-medium">{item.name}</td>
                      <td>{CATEGORY_LABELS[item.category] || item.category}</td>
                      <td>{item.unit}</td>
                      <td>{Number(item.current_stock).toFixed(1)}</td>
                      <td>{Number(item.min_stock).toFixed(1)}</td>
                      <td>{Number(item.unit_cost).toFixed(2)} ر.س</td>
                      <td className="text-xs">
                        {item.expiry_date ? new Date(item.expiry_date).toLocaleDateString('ar-SA') : '—'}
                      </td>
                      <td>
                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                          {status.label}
                        </span>
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <button onClick={() => openEdit(item)} className="p-1.5 hover:bg-blue-100 rounded text-blue-600" title="تعديل">
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button onClick={() => setShowAdjust(item)} className="p-1.5 hover:bg-amber-100 rounded text-amber-600" title="تعديل المخزون">
                            <PackagePlus className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(item.id)} className="p-1.5 hover:bg-red-100 rounded text-red-600" title="حذف">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-4 pt-4 border-t border-gray-200">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary p-2"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="text-sm text-gray-600">{page} من {totalPages}</span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary p-2"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="card w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-800">{editing ? 'تعديل صنف' : 'إضافة صنف'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-sm text-gray-600 mb-1">الاسم</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">الفئة</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="select-field">
                  <option value="">اختر الفئة</option>
                  {CATEGORIES.filter((c) => c.value).map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">الوحدة</label>
                <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">الباركود</label>
                <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">الحد الأدنى</label>
                <input type="number" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">المخزون الحالي</label>
                <input type="number" value={form.current_stock} onChange={(e) => setForm({ ...form, current_stock: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">سعر الوحدة</label>
                <input type="number" step="0.01" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">المورد</label>
                <input value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">تاريخ الصلاحية</label>
                <input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">موقع التخزين</label>
                <input value={form.storage_location} onChange={(e) => setForm({ ...form, storage_location: e.target.value })} className="input-field" />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={handleSave} disabled={saving} className="btn-primary flex-1">
                {saving ? 'جاري...' : editing ? 'تحديث' : 'إضافة'}
              </button>
              <button onClick={() => setShowModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {showAdjust && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="card w-80 mx-4 space-y-4">
            <h3 className="text-lg font-bold text-gray-800">تعديل المخزون - {showAdjust.name}</h3>
            <div>
              <label className="block text-sm text-gray-600 mb-1">نوع التعديل</label>
              <select value={adjustType} onChange={(e) => setAdjustType(e.target.value)} className="select-field">
                <option value="in">إضافة (وارد)</option>
                <option value="out">صرف (صادر)</option>
                <option value="waste">هدر</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">الكمية</label>
              <input type="number" min={0} value={adjustQty} onChange={(e) => setAdjustQty(Number(e.target.value))} className="input-field" />
            </div>
            <div className="flex gap-3">
              <button onClick={handleAdjust} className="btn-primary flex-1">تأكيد</button>
              <button onClick={() => setShowAdjust(null)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
