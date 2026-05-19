import { useState, useEffect } from 'react';
import {
  Settings, Save, Store, Phone, MapPin, Tag,
  Clock, AlertTriangle, RefreshCw, Loader2, Globe
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    restaurant_name: '',
    address: '',
    phone: '',
    tax_registration: '',
    currency: 'DZD',
    language: 'ar',
    receipt_footer: '',
    low_stock_threshold: 10,
    expiry_alert_days: 30,
    default_payment_terms: '',
  });

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/settings');
      if (res.data?.success) {
        const s = res.data.data || {};
        setForm({
          restaurant_name: s.restaurant_name || '',
          address: s.address || '',
          phone: s.phone || '',
          tax_registration: s.tax_registration || '',
          currency: s.currency || 'DZD',
          language: s.language || 'ar',
          receipt_footer: s.receipt_footer || '',
          low_stock_threshold: s.low_stock_threshold ?? 10,
          expiry_alert_days: s.expiry_alert_days ?? 30,
          default_payment_terms: s.default_payment_terms || '',
        });
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSettings(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/settings', form);
      if (res.data?.success) {
        toast.success('تم حفظ الإعدادات');
      } else {
        toast.error(res.data?.error || 'حدث خطأ');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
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
          <Settings className="w-6 h-6" /> الإعدادات
        </h1>
        <button onClick={fetchSettings} className="btn-secondary flex items-center gap-2">
          <RefreshCw className="w-4 h-4" /> تحديث
        </button>
      </div>

      <form onSubmit={handleSave} className="max-w-3xl space-y-6">
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <Store className="w-5 h-5 text-emerald-500" /> معلومات المطعم
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">اسم المطعم</label>
              <input className="input-field" value={form.restaurant_name} onChange={(e) => setForm({ ...form, restaurant_name: e.target.value })} />
            </div>
            <div>
              <label className="label">رقم الهاتف</label>
              <input className="input-field" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">العنوان</label>
              <textarea className="input-field" rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div>
              <label className="label">رقم التسجيل الضريبي</label>
              <input className="input-field" value={form.tax_registration} onChange={(e) => setForm({ ...form, tax_registration: e.target.value })} />
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <Globe className="w-5 h-5 text-blue-500" /> الإعدادات العامة
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">العملة</label>
              <select className="input-field" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                <option value="DZD">دينار جزائري (DZD)</option>
                <option value="TND">دينار تونسي (TND)</option>
                <option value="MAD">درهم مغربي (MAD)</option>
                <option value="EGP">جنيه مصري (EGP)</option>
                <option value="SAR">ريال سعودي (SAR)</option>
                <option value="AED">درهم إماراتي (AED)</option>
                <option value="USD">دولار أمريكي (USD)</option>
                <option value="EUR">يورو (EUR)</option>
              </select>
            </div>
            <div>
              <label className="label">اللغة</label>
              <select className="input-field" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
                <option value="ar">العربية</option>
              </select>
              <p className="text-xs text-gray-400 mt-1">سيتم إضافة المزيد من اللغات قريباً</p>
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <Tag className="w-5 h-5 text-purple-500" /> إعدادات الفاتورة والمخزون
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="label">نص تذييل الفاتورة</label>
              <textarea className="input-field" rows={3} value={form.receipt_footer} onChange={(e) => setForm({ ...form, receipt_footer: e.target.value })} placeholder="شكراً لزيارتكم..." />
            </div>
            <div>
              <label className="label">حد تنبيه المخزون المنخفض</label>
              <div className="flex items-center gap-2">
                <input className="input-field" type="number" min="0" value={form.low_stock_threshold} onChange={(e) => setForm({ ...form, low_stock_threshold: Number(e.target.value) })} />
                <span className="text-sm text-gray-500">وحدة</span>
              </div>
            </div>
            <div>
              <label className="label">أيام تنبيه انتهاء الصلاحية</label>
              <div className="flex items-center gap-2">
                <input className="input-field" type="number" min="1" value={form.expiry_alert_days} onChange={(e) => setForm({ ...form, expiry_alert_days: Number(e.target.value) })} />
                <span className="text-sm text-gray-500">يوم</span>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="label">شروط الدفع الافتراضية</label>
              <input className="input-field" value={form.default_payment_terms} onChange={(e) => setForm({ ...form, default_payment_terms: e.target.value })} placeholder="مثال: نقداً / أسبوع / 30 يوم" />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary flex items-center gap-2 px-8 py-2.5"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            حفظ الإعدادات
          </button>
        </div>
      </form>
    </div>
  );
}
