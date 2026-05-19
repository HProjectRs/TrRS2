import { useState, useEffect } from 'react';
import {
  Award, Gift, Plus, X, Edit3, Settings, RefreshCw,
  Loader2, TrendingUp, TrendingDown, Users
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getCustomers, getLoyaltyTiers, createLoyaltyTier
} from '../../utils/api';
import api from '../../utils/api';

const tabs = [
  { id: 'program', label: 'برنامج الولاء' },
  { id: 'transactions', label: 'المعاملات' },
];

export default function LoyaltyPage() {
  const [activeTab, setActiveTab] = useState('program');
  const [tiers, setTiers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showTierModal, setShowTierModal] = useState(false);
  const [editTier, setEditTier] = useState(null);
  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [redeemCustomerId, setRedeemCustomerId] = useState('');
  const [redeemPoints, setRedeemPoints] = useState('');
  const [redeemReward, setRedeemReward] = useState('');
  const [loyaltySettings, setLoyaltySettings] = useState({
    points_per_currency: 1, exchange_rate: 1
  });

  const [tierForm, setTierForm] = useState({
    name: '', min_points: 0, max_points: 0, discount_percent: 0, benefits: ''
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [tiersRes, custRes, txRes] = await Promise.all([
        getLoyaltyTiers(),
        getCustomers(),
        api.get('/crm/loyalty-transactions').catch(() => ({ data: { success: true, data: [] } })),
      ]);
      if (tiersRes.success) setTiers(tiersRes.data || []);
      if (custRes.success) setCustomers(custRes.data || []);
      if (txRes.data?.success) setTransactions(txRes.data.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleSaveTier = async (e) => {
    e.preventDefault();
    if (!tierForm.name) { toast.error('اسم المستوى مطلوب'); return; }
    try {
      if (editTier) {
        const res = await api.put(`/crm/loyalty-tiers/${editTier.id}`, tierForm);
        if (res.data.success) toast.success('تم تحديث المستوى');
      } else {
        const res = await createLoyaltyTier(tierForm);
        if (res.success) toast.success('تم إضافة المستوى');
      }
      setShowTierModal(false);
      setEditTier(null);
      setTierForm({ name: '', min_points: 0, max_points: 0, discount_percent: 0, benefits: '' });
      fetchData();
    } catch (err) { /* handled */ }
  };

  const openEditTier = (tier) => {
    setEditTier(tier);
    setTierForm({
      name: tier.name, min_points: tier.min_points ?? 0,
      max_points: tier.max_points ?? 0, discount_percent: tier.discount_percent ?? 0,
      benefits: tier.benefits || ''
    });
    setShowTierModal(true);
  };

  const handleRedeem = async () => {
    if (!redeemCustomerId || !redeemPoints || Number(redeemPoints) <= 0) {
      toast.error('اختر العميل وأدخل النقاط');
      return;
    }
    try {
      const res = await api.post(`/crm/customers/${redeemCustomerId}/redeem`, {
        points: Number(redeemPoints), reward: redeemReward
      });
      if (res.data.success) {
        toast.success('تم استبدال النقاط');
        setShowRedeemModal(false);
        setRedeemCustomerId('');
        setRedeemPoints('');
        setRedeemReward('');
        fetchData();
      }
    } catch (err) { /* handled */ }
  };

  const handleSaveSettings = async () => {
    try {
      const res = await api.put('/crm/loyalty-settings', loyaltySettings);
      if (res.data.success) toast.success('تم حفظ الإعدادات');
    } catch (err) { /* handled */ }
  };

  const selectedCustomer = customers.find((c) => String(c.id) === String(redeemCustomerId));

  return (
    <div className="p-6 space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">برنامج الولاء</h1>
        <div className="flex items-center gap-3">
          <button onClick={() => setShowRedeemModal(true)} className="btn-secondary flex items-center gap-2">
            <Gift className="w-4 h-4" /> استبدال نقاط
          </button>
          <button onClick={fetchData} className="btn-secondary flex items-center gap-2">
            <RefreshCw className="w-4 h-4" /> تحديث
          </button>
        </div>
      </div>

      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === t.id ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>
      ) : activeTab === 'program' ? (
        <div className="space-y-6">
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" /> مستويات الولاء
              </h2>
              <button onClick={() => { setEditTier(null); setTierForm({ name: '', min_points: 0, max_points: 0, discount_percent: 0, benefits: '' }); setShowTierModal(true); }} className="btn-primary flex items-center gap-1 text-sm">
                <Plus className="w-3.5 h-3.5" /> إضافة مستوى
              </button>
            </div>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>المستوى</th>
                    <th>الحد الأدنى للنقاط</th>
                    <th>الحد الأعلى</th>
                    <th>نسبة الخصم</th>
                    <th>المزايا</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {tiers.length === 0 ? (
                    <tr><td colSpan={6} className="text-center text-gray-400 py-8">لا توجد مستويات</td></tr>
                  ) : tiers.map((tier) => (
                    <tr key={tier.id}>
                      <td className="font-medium">{tier.name}</td>
                      <td>{tier.min_points ?? 0}</td>
                      <td>{tier.max_points ?? '∞'}</td>
                      <td className="text-emerald-600 font-medium">{tier.discount_percent ?? 0}%</td>
                      <td className="max-w-xs truncate">{tier.benefits || '—'}</td>
                      <td>
                        <button onClick={() => openEditTier(tier)} className="text-gray-400 hover:text-emerald-600">
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <Settings className="w-5 h-5 text-gray-500" /> إعدادات برنامج الولاء
              </h2>
              <button onClick={handleSaveSettings} className="btn-primary text-sm">حفظ الإعدادات</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">النقاط لكل عملة</label>
                <input className="input-field" type="number" min="0" step="0.01"
                  value={loyaltySettings.points_per_currency}
                  onChange={(e) => setLoyaltySettings({ ...loyaltySettings, points_per_currency: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="label">سعر صرف النقاط (نقطة ← عملة)</label>
                <input className="input-field" type="number" min="0" step="0.01"
                  value={loyaltySettings.exchange_rate}
                  onChange={(e) => setLoyaltySettings({ ...loyaltySettings, exchange_rate: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-800">سجل المعاملات</h2>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>العميل</th>
                  <th>النقاط</th>
                  <th>النوع</th>
                  <th>المرجع</th>
                  <th>التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0 ? (
                  <tr><td colSpan={5} className="text-center text-gray-400 py-8">لا توجد معاملات</td></tr>
                ) : transactions.map((tx, i) => (
                  <tr key={tx.id || i}>
                    <td className="font-medium">{tx.customer_name || `#${tx.customer_id}`}</td>
                    <td className={`font-medium ${tx.type === 'earn' || tx.type === 'إضافة' ? 'text-emerald-600' : 'text-red-600'}`}>
                      {tx.type === 'earn' || tx.type === 'إضافة' ? '+' : '-'}{tx.points ?? tx.amount ?? 0}
                    </td>
                    <td>
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        tx.type === 'earn' || tx.type === 'إضافة' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {tx.type === 'earn' ? 'إضافة' : tx.type === 'redeem' ? 'استبدال' : tx.type}
                      </span>
                    </td>
                    <td className="text-gray-500">{tx.reference || '—'}</td>
                    <td className="text-gray-500">{tx.created_at ? new Date(tx.created_at).toLocaleDateString('ar-SA') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showTierModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowTierModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-800">{editTier ? 'تعديل المستوى' : 'إضافة مستوى جديد'}</h2>
              <button onClick={() => setShowTierModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleSaveTier} className="space-y-4">
              <div><label className="label">اسم المستوى</label><input className="input-field" value={tierForm.name} onChange={(e) => setTierForm({ ...tierForm, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="label">الحد الأدنى للنقاط</label><input className="input-field" type="number" min="0" value={tierForm.min_points} onChange={(e) => setTierForm({ ...tierForm, min_points: Number(e.target.value) })} /></div>
                <div><label className="label">الحد الأعلى</label><input className="input-field" type="number" min="0" value={tierForm.max_points} onChange={(e) => setTierForm({ ...tierForm, max_points: Number(e.target.value) })} /></div>
              </div>
              <div><label className="label">نسبة الخصم (%)</label><input className="input-field" type="number" min="0" max="100" step="0.1" value={tierForm.discount_percent} onChange={(e) => setTierForm({ ...tierForm, discount_percent: Number(e.target.value) })} /></div>
              <div><label className="label">المزايا</label><textarea className="input-field" rows={3} value={tierForm.benefits} onChange={(e) => setTierForm({ ...tierForm, benefits: e.target.value })} /></div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1">حفظ</button>
                <button type="button" onClick={() => setShowTierModal(false)} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showRedeemModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowRedeemModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-800">استبدال نقاط الولاء</h2>
              <button onClick={() => setShowRedeemModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">اختر العميل</label>
                <select className="input-field" value={redeemCustomerId} onChange={(e) => setRedeemCustomerId(e.target.value)}>
                  <option value="">-- اختر --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} - {c.phone} (النقاط: {c.loyalty_points ?? 0})</option>
                  ))}
                </select>
                {selectedCustomer && (
                  <p className="text-sm text-gray-500 mt-1">الرصيد الحالي: <span className="font-bold text-emerald-600">{selectedCustomer.loyalty_points ?? 0} نقطة</span></p>
                )}
              </div>
              <div><label className="label">المكافأة</label><input className="input-field" value={redeemReward} onChange={(e) => setRedeemReward(e.target.value)} placeholder="مثال: خصم 10%" /></div>
              <div><label className="label">عدد النقاط للاستبدال</label><input className="input-field" type="number" min="1" value={redeemPoints} onChange={(e) => setRedeemPoints(e.target.value)} /></div>
              <div className="flex gap-3 pt-2">
                <button onClick={handleRedeem} className="btn-primary flex-1">تأكيد الاستبدال</button>
                <button onClick={() => setShowRedeemModal(false)} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
