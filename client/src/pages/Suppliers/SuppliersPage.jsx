import { useState, useEffect } from 'react';
import {
  Plus, Search, Pencil, Trash2, X, Loader2, Star, ChevronDown, ChevronUp,
  Building2, Phone, Mail, MapPin, Truck, Package
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getSuppliers, createSupplier, getSupplier, updateSupplier, rateSupplier
} from '../../utils/api';

const defaultForm = {
  company_name: '', contact_name: '', phone: '', email: '',
  address: '', commercial_registry: '', payment_terms: '',
};

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [expandedData, setExpandedData] = useState(null);
  const [expandedLoading, setExpandedLoading] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [ratingInput, setRatingInput] = useState({ value: 5, comment: '' });

  const fetchSuppliers = async () => {
    setLoading(true);
    try {
      const res = await getSuppliers();
      if (res.success) setSuppliers(res.data || []);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSuppliers(); }, []);

  const filtered = suppliers.filter((s) =>
    !search || s.company_name?.includes(search) || s.contact_name?.includes(search) || s.phone?.includes(search)
  );

  const openAdd = () => {
    setEditing(null);
    setForm(defaultForm);
    setShowModal(true);
  };

  const openEdit = (sup) => {
    setEditing(sup);
    setForm({
      company_name: sup.company_name || '',
      contact_name: sup.contact_name || '',
      phone: sup.phone || '',
      email: sup.email || '',
      address: sup.address || '',
      commercial_registry: sup.commercial_registry || '',
      payment_terms: sup.payment_terms || '',
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = editing
        ? await updateSupplier(editing.id, form)
        : await createSupplier(form);
      if (res.success) {
        toast.success(editing ? 'تم تحديث المورد' : 'تم إضافة المورد');
        setShowModal(false);
        fetchSuppliers();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      const { deleteItem } = await import('../../utils/api');
      await deleteItem(deleteId);
      toast.success('تم حذف المورد');
      setDeleteId(null);
      fetchSuppliers();
    } catch (err) {}
  };

  const toggleExpand = async (id) => {
    if (expandedId === id) {
      setExpandedId(null);
      setExpandedData(null);
      return;
    }
    setExpandedId(id);
    setExpandedLoading(true);
    try {
      const res = await getSupplier(id);
      if (res.success) setExpandedData(res.data);
    } catch (err) {} finally {
      setExpandedLoading(false);
    }
  };

  const handleRate = async () => {
    if (!expandedData) return;
    try {
      const res = await rateSupplier(expandedData.id, {
        rating: ratingInput.value,
        comment: ratingInput.comment,
      });
      if (res.success) {
        toast.success('تم إضافة التقييم');
        setRatingInput({ value: 5, comment: '' });
        const refreshed = await getSupplier(expandedData.id);
        if (refreshed.success) setExpandedData(refreshed.data);
        fetchSuppliers();
      }
    } catch (err) {}
  };

  const renderStars = (rating) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Star key={i} className={`w-4 h-4 ${i <= Math.round(rating || 0) ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}`} />
      );
    }
    return <div className="flex items-center gap-0.5">{stars}</div>;
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <Building2 className="w-6 h-6 text-emerald-600" /> إدارة الموردين
        </h1>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة مورد
        </button>
      </div>

      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث عن مورد..." className="input w-full pr-10" />
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="space-y-3">
          {filtered.map((sup) => (
            <div key={sup.id} className="card overflow-hidden">
              <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50" onClick={() => toggleExpand(sup.id)}>
                <div className="flex items-center gap-4 flex-1">
                  <div className="p-2 bg-gray-100 rounded-lg">
                    <Building2 className="w-6 h-6 text-gray-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-gray-800">{sup.company_name}</p>
                    <p className="text-sm text-gray-500">{sup.contact_name || '—'}</p>
                  </div>
                  <div className="hidden md:flex items-center gap-6 text-sm text-gray-500">
                    <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {sup.phone || '—'}</span>
                    <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {sup.email || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {renderStars(sup.rating)}
                  </div>
                  <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${sup.status !== 'inactive' ? 'status-paid' : 'status-cancelled'}`}>
                    {sup.status === 'inactive' ? 'غير نشط' : 'نشط'}
                  </span>
                </div>
                <div className="flex items-center gap-2 mr-4" onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => openEdit(sup)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => setDeleteId(sup.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4" /></button>
                  {expandedId === sup.id ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                </div>
              </div>

              {expandedId === sup.id && (
                <div className="border-t bg-gray-50 p-4">
                  {expandedLoading ? (
                    <div className="flex justify-center py-4"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>
                  ) : expandedData ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="card bg-white">
                        <h4 className="font-semibold text-gray-700 mb-2">معلومات المورد</h4>
                        <div className="space-y-1 text-sm">
                          <p><span className="text-gray-500">العنوان:</span> {expandedData.address || '—'}</p>
                          <p><span className="text-gray-500">السجل التجاري:</span> {expandedData.commercial_registry || '—'}</p>
                          <p><span className="text-gray-500">شروط الدفع:</span> {expandedData.payment_terms || '—'}</p>
                        </div>
                      </div>
                      <div className="card bg-white">
                        <h4 className="font-semibold text-gray-700 mb-2">التقييمات</h4>
                        <div className="space-y-2">
                          {(expandedData.ratings || []).slice(-3).reverse().map((r, i) => (
                            <div key={i} className="text-sm">
                              <div className="flex items-center gap-1">{renderStars(r.rating)}</div>
                              <p className="text-gray-500 text-xs">{r.comment || ''}</p>
                            </div>
                          ))}
                          {(!expandedData.ratings || expandedData.ratings.length === 0) && (
                            <p className="text-gray-400 text-xs">لا توجد تقييمات</p>
                          )}
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <select value={ratingInput.value} onChange={(e) => setRatingInput({ ...ratingInput, value: Number(e.target.value) })} className="input text-sm w-20">
                            {[1, 2, 3, 4, 5].map((v) => (
                              <option key={v} value={v}>{v}</option>
                            ))}
                          </select>
                          <button onClick={handleRate} className="btn-primary text-xs py-1 px-2">تقييم</button>
                        </div>
                      </div>
                      <div className="card bg-white">
                        <h4 className="font-semibold text-gray-700 mb-2">آخر طلبات الشراء</h4>
                        <div className="space-y-1 text-sm">
                          {(expandedData.recent_orders || []).slice(0, 5).map((o) => (
                            <p key={o.id}>#{o.id} - {Number(o.total || 0).toLocaleString('ar-SA')} ر.س</p>
                          ))}
                          {(!expandedData.recent_orders || expandedData.recent_orders.length === 0) && (
                            <p className="text-gray-400 text-xs">لا توجد طلبات</p>
                          )}
                        </div>
                      </div>
                      <div className="card bg-white">
                        <h4 className="font-semibold text-gray-700 mb-2">الأصناف الموردة</h4>
                        <div className="space-y-1 text-sm">
                          {(expandedData.items_supplied || []).slice(0, 5).map((item) => (
                            <p key={item.id}>{item.name} ({item.quantity || 0})</p>
                          ))}
                          {(!expandedData.items_supplied || expandedData.items_supplied.length === 0) && (
                            <p className="text-gray-400 text-xs">لا توجد أصناف</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-center text-gray-400 py-8">لا يوجد موردون</p>
          )}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold text-gray-800">{editing ? 'تعديل مورد' : 'إضافة مورد'}</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <form onSubmit={handleSave} className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">اسم الشركة</label>
                  <input required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="input w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">المسؤول</label>
                  <input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} className="input w-full" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">الهاتف</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">البريد الإلكتروني</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input w-full" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">العنوان</label>
                <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="input w-full" rows={2} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">السجل التجاري</label>
                  <input value={form.commercial_registry} onChange={(e) => setForm({ ...form, commercial_registry: e.target.value })} className="input w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">شروط الدفع</label>
                  <input value={form.payment_terms} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })} className="input w-full" placeholder="مثال: 30 يوم" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
                <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editing ? 'تحديث' : 'إضافة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setDeleteId(null)}>
          <div className="bg-white rounded-xl shadow-xl p-6 mx-4 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-800 mb-2">تأكيد الحذف</h3>
            <p className="text-gray-600 mb-4">هل أنت متأكد من حذف هذا المورد؟</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeleteId(null)} className="btn-secondary">إلغاء</button>
              <button onClick={handleDelete} className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700">حذف</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
