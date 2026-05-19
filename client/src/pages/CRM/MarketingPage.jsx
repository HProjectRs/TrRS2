import { useState, useEffect } from 'react';
import {
  Megaphone, Plus, X, Send, Loader2, RefreshCw,
  MessageSquare, Smartphone, Users, Calendar, CheckCircle, Clock
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getCampaigns, createCampaign, sendCampaign, getCustomers } from '../../utils/api';
import api from '../../utils/api';

const statusColors = {
  draft: 'bg-gray-100 text-gray-700',
  sent: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-red-100 text-red-700',
  scheduled: 'bg-blue-100 text-blue-700',
};

const statusLabels = {
  draft: 'مسودة', sent: 'مرسلة', failed: 'فشل', scheduled: 'مجدولة'
};

const typeIcons = { SMS: Smartphone, WhatsApp: MessageSquare };

export default function MarketingPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [previewCount, setPreviewCount] = useState(0);
  const [sending, setSending] = useState(null);

  const [form, setForm] = useState({
    name: '', type: 'SMS', target_tier: '', message: '', scheduled_date: ''
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [campRes, custRes] = await Promise.all([
        getCampaigns(),
        getCustomers(),
      ]);
      if (campRes.success) setCampaigns(campRes.data || []);
      if (custRes.success) setCustomers(custRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    if (!form.target_tier) {
      setPreviewCount(customers.length);
    } else {
      const count = customers.filter((c) => {
        if (form.target_tier === 'الكل') return true;
        return (c.level || 'Bronze') === form.target_tier;
      }).length;
      setPreviewCount(count);
    }
  }, [form.target_tier, customers]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name || !form.message) {
      toast.error('اسم الحملة ونص الرسالة مطلوبان');
      return;
    }
    try {
      const res = await createCampaign(form);
      if (res.success) {
        toast.success('تم إنشاء الحملة');
        setShowModal(false);
        setForm({ name: '', type: 'SMS', target_tier: '', message: '', scheduled_date: '' });
        fetchData();
      }
    } catch (err) { /* handled */ }
  };

  const handleSend = async (id) => {
    setSending(id);
    try {
      const res = await sendCampaign(id);
      if (res.success) {
        toast.success('تم إرسال الحملة');
        fetchData();
      }
    } catch (err) { /* handled */ }
    finally { setSending(null); }
  };

  return (
    <div className="p-6 space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">الحملات التسويقية</h1>
        <div className="flex items-center gap-3">
          <button onClick={fetchData} className="btn-secondary flex items-center gap-2">
            <RefreshCw className="w-4 h-4" /> تحديث
          </button>
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" /> حملة جديدة
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-6 h-6 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>اسم الحملة</th>
                <th>النوع</th>
                <th>الفئة المستهدفة</th>
                <th>تاريخ الإرسال</th>
                <th>عدد المستلمين</th>
                <th>الحالة</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {campaigns.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-gray-400 py-8">لا توجد حملات</td></tr>
              ) : campaigns.map((camp) => {
                const TypeIcon = typeIcons[camp.type] || Smartphone;
                return (
                  <tr key={camp.id}>
                    <td className="font-medium">{camp.name}</td>
                    <td>
                      <span className="inline-flex items-center gap-1 text-sm">
                        <TypeIcon className="w-4 h-4 text-gray-500" /> {camp.type}
                      </span>
                    </td>
                    <td>{camp.target_tier || 'الكل'}</td>
                    <td className="text-gray-500">
                      {camp.sent_at ? new Date(camp.sent_at).toLocaleDateString('ar-SA') : camp.scheduled_date ? new Date(camp.scheduled_date).toLocaleDateString('ar-SA') : '—'}
                    </td>
                    <td>{camp.sent_count ?? 0}</td>
                    <td>
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[camp.status] || statusColors.draft}`}>
                        {statusLabels[camp.status] || camp.status}
                      </span>
                    </td>
                    <td>
                      {(camp.status === 'draft' || camp.status === 'failed') && (
                        <button
                          onClick={() => handleSend(camp.id)}
                          disabled={sending === camp.id}
                          className="btn-primary text-xs flex items-center gap-1 px-3 py-1.5"
                        >
                          {sending === camp.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                          {camp.status === 'failed' ? 'إعادة إرسال' : 'إرسال'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-800">حملة تسويقية جديدة</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div><label className="label">اسم الحملة</label><input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">نوع الحملة</label>
                  <select className="input-field" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                    <option value="SMS">SMS</option>
                    <option value="WhatsApp">WhatsApp</option>
                  </select>
                </div>
                <div>
                  <label className="label">الفئة المستهدفة</label>
                  <select className="input-field" value={form.target_tier} onChange={(e) => setForm({ ...form, target_tier: e.target.value })}>
                    <option value="">الكل</option>
                    <option value="Bronze">Bronze</option>
                    <option value="Silver">Silver</option>
                    <option value="Gold">Gold</option>
                    <option value="Platinum">Platinum</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">نص الرسالة</label>
                <textarea className="input-field" rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} maxLength={1000} />
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-gray-400">{form.message.length}/1000</span>
                  <span className="text-xs text-gray-500 flex items-center gap-1">
                    <Users className="w-3 h-3" /> عدد المستلمين المتوقع: <strong>{previewCount}</strong>
                  </span>
                </div>
              </div>
              <div>
                <label className="label">تاريخ الإرسال (اختياري)</label>
                <input className="input-field" type="datetime-local" value={form.scheduled_date} onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })} />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1">إنشاء الحملة</button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
