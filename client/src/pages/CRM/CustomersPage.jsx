import { useState, useEffect } from 'react';
import {
  Search, Users, UserPlus, Star, Phone, Mail, Calendar,
  Gift, MessageSquare, Edit3, Plus, X, ChevronDown, ChevronUp,
  Loader2, Award, TrendingUp, MapPin
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getCustomers, createCustomer, getCustomer, updateCustomer,
  getCustomerOrders, getCustomerLoyalty
} from '../../utils/api';
import api from '../../utils/api';

const levelColors = {
  Bronze: 'bg-amber-100 text-amber-800 border-amber-300',
  Silver: 'bg-gray-100 text-gray-800 border-gray-400',
  Gold: 'bg-yellow-100 text-yellow-800 border-yellow-500',
  Platinum: 'bg-purple-100 text-purple-800 border-purple-500',
};

const levelBadge = (level) => {
  const c = levelColors[level] || levelColors.Bronze;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${c}`}>
      <Award className="w-3 h-3" /> {level}
    </span>
  );
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [customerDetail, setCustomerDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [showPointsModal, setShowPointsModal] = useState(false);
  const [pointsCustomer, setPointsCustomer] = useState(null);
  const [pointsAmount, setPointsAmount] = useState('');
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [messageCustomer, setMessageCustomer] = useState(null);
  const [messageText, setMessageText] = useState('');

  const [form, setForm] = useState({
    name: '', phone: '', email: '', birthday: '', preferences: '', allergies: ''
  });

  const fetchCustomers = async (q = '') => {
    try {
      const res = await getCustomers(q || undefined);
      if (res.success) setCustomers(res.data || []);
      else toast.error(res.error || 'حدث خطأ');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => fetchCustomers(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  const toggleExpand = async (id) => {
    if (expandedId === id) {
      setExpandedId(null);
      setCustomerDetail(null);
      return;
    }
    setExpandedId(id);
    setDetailLoading(true);
    try {
      const [custRes, ordersRes, loyaltyRes] = await Promise.all([
        getCustomer(id),
        getCustomerOrders(id),
        getCustomerLoyalty(id),
      ]);
      setCustomerDetail({
        info: custRes.success ? custRes.data : null,
        orders: ordersRes.success ? ordersRes.data : [],
        loyalty: loyaltyRes.success ? loyaltyRes.data : null,
      });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name || !form.phone) { toast.error('الاسم والهاتف مطلوبان'); return; }
    try {
      const res = await createCustomer(form);
      if (res.success) {
        toast.success('تم إضافة العميل');
        setShowAddModal(false);
        setForm({ name: '', phone: '', email: '', birthday: '', preferences: '', allergies: '' });
        fetchCustomers(search);
      }
    } catch (err) { /* handled by interceptor */ }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editingCustomer) return;
    try {
      const res = await updateCustomer(editingCustomer.id, form);
      if (res.success) {
        toast.success('تم تحديث العميل');
        setShowEditModal(false);
        setEditingCustomer(null);
        setForm({ name: '', phone: '', email: '', birthday: '', preferences: '', allergies: '' });
        fetchCustomers(search);
        if (expandedId === editingCustomer.id) toggleExpand(editingCustomer.id);
      }
    } catch (err) { /* handled */ }
  };

  const openEdit = (c) => {
    setEditingCustomer(c);
    setForm({
      name: c.name || '', phone: c.phone || '', email: c.email || '',
      birthday: c.birthday || '', preferences: c.preferences || '', allergies: c.allergies || ''
    });
    setShowEditModal(true);
  };

  const handleAddPoints = async () => {
    if (!pointsCustomer || !pointsAmount || Number(pointsAmount) <= 0) {
      toast.error('أدخل عدد النقاط');
      return;
    }
    try {
      const res = await api.post(`/crm/customers/${pointsCustomer.id}/points`, { points: Number(pointsAmount) });
      if (res.data.success) {
        toast.success('تم إضافة النقاط');
        setShowPointsModal(false);
        setPointsAmount('');
        setPointsCustomer(null);
        if (expandedId) toggleExpand(expandedId);
        fetchCustomers(search);
      }
    } catch (err) { /* handled */ }
  };

  const handleSendMessage = async () => {
    if (!messageCustomer || !messageText.trim()) {
      toast.error('أدخل نص الرسالة');
      return;
    }
    try {
      const res = await api.post(`/crm/customers/${messageCustomer.id}/message`, { message: messageText });
      if (res.data.success) {
        toast.success('تم إرسال الرسالة');
        setShowMessageModal(false);
        setMessageText('');
        setMessageCustomer(null);
      }
    } catch (err) { /* handled */ }
  };

  const totalCustomers = customers.length;
  const newThisMonth = customers.filter((c) => {
    if (!c.created_at) return false;
    const d = new Date(c.created_at);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  const topSpender = customers.reduce((max, c) => {
    return (c.total_spent || 0) > (max?.total_spent || 0) ? c : max;
  }, null);

  return (
    <div className="p-6 space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">إدارة العملاء</h1>
        <button onClick={() => setShowAddModal(true)} className="btn-primary flex items-center gap-2">
          <UserPlus className="w-4 h-4" /> إضافة عميل
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="bg-blue-500 p-2 rounded-lg"><Users className="w-5 h-5 text-white" /></div>
            <span className="text-sm text-gray-500">إجمالي العملاء</span>
          </div>
          <p className="mt-3 text-2xl font-bold text-gray-800">{totalCustomers}</p>
        </div>
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-500 p-2 rounded-lg"><TrendingUp className="w-5 h-5 text-white" /></div>
            <span className="text-sm text-gray-500">عملاء جدد هذا الشهر</span>
          </div>
          <p className="mt-3 text-2xl font-bold text-gray-800">{newThisMonth}</p>
        </div>
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="bg-amber-500 p-2 rounded-lg"><Star className="w-5 h-5 text-white" /></div>
            <span className="text-sm text-gray-500">أعلى إنفاق</span>
          </div>
          <p className="mt-3 text-2xl font-bold text-gray-800">
            {topSpender ? `${topSpender.name} (${Number(topSpender.total_spent || 0).toFixed(2)})` : '—'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو رقم الهاتف..."
            className="input-field pr-10"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>الهاتف</th>
                <th>الزيارات</th>
                <th>إجمالي الإنفاق</th>
                <th>النقاط</th>
                <th>المستوى</th>
                <th>آخر زيارة</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {customers.length === 0 ? (
                <tr><td colSpan={8} className="text-center text-gray-400 py-8">لا يوجد عملاء</td></tr>
              ) : customers.map((c) => (
                <>
                  <tr key={c.id} className="cursor-pointer hover:bg-gray-50" onClick={() => toggleExpand(c.id)}>
                    <td className="font-medium">{c.name}</td>
                    <td dir="ltr" className="text-left">{c.phone}</td>
                    <td>{c.visits ?? 0}</td>
                    <td>{Number(c.total_spent || 0).toFixed(2)} د.ج</td>
                    <td>{c.loyalty_points ?? 0}</td>
                    <td>{levelBadge(c.level || 'Bronze')}</td>
                    <td className="text-gray-500">
                      {c.last_visit ? new Date(c.last_visit).toLocaleDateString('ar-SA') : '—'}
                    </td>
                    <td>
                      {expandedId === c.id ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </td>
                  </tr>
                  {expandedId === c.id && (
                    <tr key={`${c.id}-detail`}>
                      <td colSpan={8} className="p-4 bg-gray-50">
                        {detailLoading ? (
                          <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-emerald-600" /></div>
                        ) : customerDetail ? (
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <div className="space-y-4">
                              <h3 className="font-semibold text-gray-800 flex items-center gap-2"><Users className="w-4 h-4" /> الملف الشخصي</h3>
                              <div className="bg-white rounded-lg p-4 space-y-2 text-sm">
                                {customerDetail.info && (
                                  <>
                                    <p><span className="text-gray-500">الاسم:</span> {customerDetail.info.name}</p>
                                    <p><span className="text-gray-500">الهاتف:</span> {customerDetail.info.phone}</p>
                                    <p><span className="text-gray-500">البريد:</span> {customerDetail.info.email || '—'}</p>
                                    <p><span className="text-gray-500">تاريخ الميلاد:</span> {customerDetail.info.birthday ? new Date(customerDetail.info.birthday).toLocaleDateString('ar-SA') : '—'}</p>
                                    <p><span className="text-gray-500">التفضيلات:</span> {customerDetail.info.preferences || '—'}</p>
                                    <p><span className="text-gray-500">الحساسيات:</span> {customerDetail.info.allergies || '—'}</p>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="space-y-4">
                              <h3 className="font-semibold text-gray-800 flex items-center gap-2"><Calendar className="w-4 h-4" /> آخر الطلبات</h3>
                              <div className="bg-white rounded-lg p-4">
                                {customerDetail.orders && customerDetail.orders.length > 0 ? (
                                  <div className="space-y-2">
                                    {customerDetail.orders.slice(0, 5).map((o) => (
                                      <div key={o.id} className="flex items-center justify-between p-2 bg-gray-50 rounded text-sm">
                                        <span className="font-medium">#{o.id}</span>
                                        <span className="text-gray-500">{new Date(o.created_at).toLocaleDateString('ar-SA')}</span>
                                        <span>{Number(o.total || 0).toFixed(2)} د.ج</span>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-gray-400 text-sm text-center">لا توجد طلبات</p>
                                )}
                              </div>
                            </div>
                            <div className="space-y-4">
                              <h3 className="font-semibold text-gray-800 flex items-center gap-2"><Gift className="w-4 h-4" /> نقاط الولاء</h3>
                              <div className="bg-white rounded-lg p-4 space-y-3 text-sm">
                                {customerDetail.loyalty ? (
                                  <>
                                    <div className="flex justify-between"><span className="text-gray-500">النقاط المكتسبة:</span><span className="font-medium">{customerDetail.loyalty.total_earned || 0}</span></div>
                                    <div className="flex justify-between"><span className="text-gray-500">النقاط المستبدلة:</span><span className="font-medium">{customerDetail.loyalty.total_redeemed || 0}</span></div>
                                    <div className="flex justify-between border-t pt-2"><span className="text-gray-500">الرصيد الحالي:</span><span className="font-bold text-emerald-600">{customerDetail.loyalty.current_balance || c.loyalty_points || 0}</span></div>
                                  </>
                                ) : (
                                  <p className="text-gray-400 text-sm text-center">—</p>
                                )}
                              </div>
                            </div>
                            <div className="lg:col-span-3 flex items-center gap-3 pt-2 border-t">
                              <button onClick={() => openEdit(c)} className="btn-secondary flex items-center gap-1 text-sm">
                                <Edit3 className="w-3.5 h-3.5" /> تعديل
                              </button>
                              <button onClick={() => { setPointsCustomer(c); setShowPointsModal(true); }} className="btn-secondary flex items-center gap-1 text-sm">
                                <Plus className="w-3.5 h-3.5" /> إضافة نقاط
                              </button>
                              <button onClick={() => { setMessageCustomer(c); setShowMessageModal(true); }} className="btn-secondary flex items-center gap-1 text-sm">
                                <MessageSquare className="w-3.5 h-3.5" /> إرسال رسالة
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-800">إضافة عميل جديد</h2>
              <button onClick={() => setShowAddModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div><label className="label">الاسم *</label><input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><label className="label">رقم الهاتف *</label><input className="input-field" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className="label">البريد الإلكتروني</label><input className="input-field" type="email" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><label className="label">تاريخ الميلاد</label><input className="input-field" type="date" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} /></div>
              <div><label className="label">التفضيلات</label><textarea className="input-field" rows={2} value={form.preferences} onChange={(e) => setForm({ ...form, preferences: e.target.value })} /></div>
              <div><label className="label">الحساسيات</label><textarea className="input-field" rows={2} value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} /></div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1">حفظ</button>
                <button type="button" onClick={() => setShowAddModal(false)} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowEditModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-800">تعديل بيانات العميل</h2>
              <button onClick={() => { setShowEditModal(false); setEditingCustomer(null); }}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleUpdate} className="space-y-4">
              <div><label className="label">الاسم *</label><input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><label className="label">رقم الهاتف *</label><input className="input-field" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className="label">البريد الإلكتروني</label><input className="input-field" type="email" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><label className="label">تاريخ الميلاد</label><input className="input-field" type="date" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} /></div>
              <div><label className="label">التفضيلات</label><textarea className="input-field" rows={2} value={form.preferences} onChange={(e) => setForm({ ...form, preferences: e.target.value })} /></div>
              <div><label className="label">الحساسيات</label><textarea className="input-field" rows={2} value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} /></div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1">حفظ التغييرات</button>
                <button type="button" onClick={() => { setShowEditModal(false); setEditingCustomer(null); }} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPointsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowPointsModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-gray-800 mb-4">إضافة نقاط - {pointsCustomer?.name}</h2>
            <div className="space-y-4">
              <div><label className="label">عدد النقاط</label><input className="input-field" type="number" min="1" value={pointsAmount} onChange={(e) => setPointsAmount(e.target.value)} /></div>
              <div className="flex gap-3">
                <button onClick={handleAddPoints} className="btn-primary flex-1">إضافة</button>
                <button onClick={() => { setShowPointsModal(false); setPointsAmount(''); setPointsCustomer(null); }} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showMessageModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowMessageModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-gray-800 mb-4">إرسال رسالة - {messageCustomer?.name}</h2>
            <div className="space-y-4">
              <div>
                <label className="label">نص الرسالة</label>
                <textarea className="input-field" rows={4} value={messageText} onChange={(e) => setMessageText(e.target.value)} maxLength={500} />
                <p className="text-xs text-gray-400 mt-1">{messageText.length}/500</p>
              </div>
              <div className="flex gap-3">
                <button onClick={handleSendMessage} className="btn-primary flex-1">إرسال</button>
                <button onClick={() => { setShowMessageModal(false); setMessageText(''); setMessageCustomer(null); }} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
