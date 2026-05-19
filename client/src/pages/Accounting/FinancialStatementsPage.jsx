import { useState, useEffect } from 'react';
import {
  FileText, TrendingUp, TrendingDown, Calendar, Loader2,
  Scale, DollarSign
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getTrialBalance, getProfitLoss } from '../../utils/api';

const accountTypeNames = {
  asset: 'أصول',
  liability: 'خصوم',
  equity: 'حقوق ملكية',
  revenue: 'إيرادات',
  expense: 'مصروفات',
};

export default function FinancialStatementsPage() {
  const [tab, setTab] = useState('trial');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [trialBalance, setTrialBalance] = useState(null);
  const [profitLoss, setProfitLoss] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (tab === 'trial') {
        const res = await getTrialBalance();
        if (res.success) setTrialBalance(res.data);
      } else {
        const res = await getProfitLoss(startDate || undefined, endDate || undefined);
        if (res.success) setProfitLoss(res.data);
      }
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [tab, startDate, endDate]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <FileText className="w-6 h-6 text-emerald-600" /> القوائم المالية
        </h1>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-gray-500" />
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" />
          <span className="text-gray-400">—</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" />
        </div>
      </div>

      <div className="flex gap-2 border-b">
        <button
          onClick={() => setTab('trial')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition flex items-center gap-2 ${tab === 'trial' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-gray-500'}`}
        >
          <Scale className="w-4 h-4" /> ميزان المراجعة
        </button>
        <button
          onClick={() => setTab('pl')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition flex items-center gap-2 ${tab === 'pl' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-gray-500'}`}
        >
          <TrendingUp className="w-4 h-4" /> قائمة الأرباح والخسائر
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : tab === 'trial' ? (
        <div className="table-container">
          <div className="p-4 border-b bg-gray-50">
            <h2 className="font-bold text-gray-800">ميزان المراجعة</h2>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>رمز الحساب</th>
                <th>اسم الحساب</th>
                <th>مدين</th>
                <th>دائن</th>
              </tr>
            </thead>
            <tbody>
              {(trialBalance?.accounts || []).map((acc) => (
                <tr key={acc.id}>
                  <td className="font-mono text-sm">{acc.code}</td>
                  <td>{acc.name}</td>
                  <td className="font-mono" dir="ltr">{Number(acc.total_debit || 0).toLocaleString('ar-SA')}</td>
                  <td className="font-mono" dir="ltr">{Number(acc.total_credit || 0).toLocaleString('ar-SA')}</td>
                </tr>
              ))}
              {(trialBalance?.accounts || []).length > 0 && (
                <tr className="font-bold bg-gray-50">
                  <td colSpan={2}>المجموع</td>
                  <td dir="ltr">{Number(trialBalance.total_debit || 0).toLocaleString('ar-SA')}</td>
                  <td dir="ltr">{Number(trialBalance.total_credit || 0).toLocaleString('ar-SA')}</td>
                </tr>
              )}
              {(trialBalance?.accounts || []).length === 0 && (
                <tr><td colSpan={4} className="text-center text-gray-400 py-8">لا توجد بيانات</td></tr>
              )}
            </tbody>
          </table>
          {trialBalance && (
            <div className="p-4 border-t bg-gray-50 flex items-center gap-2">
              <span className="text-sm font-medium">
                {Number(trialBalance.total_debit || 0).toFixed(2) === Number(trialBalance.total_credit || 0).toFixed(2)
                  ? '✓ الميزانية متوازنة'
                  : '✗ الميزانية غير متوازنة'}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="card">
            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-emerald-600" /> الإيرادات
            </h2>
            <div className="space-y-2">
              {(profitLoss?.revenues || []).map((r) => (
                <div key={r.id} className="flex justify-between py-1">
                  <span className="text-gray-700">{r.name}</span>
                  <span className="font-medium">{Number(r.amount || 0).toLocaleString('ar-SA')}</span>
                </div>
              ))}
              {(!profitLoss?.revenues || profitLoss.revenues.length === 0) && (
                <p className="text-gray-400 text-sm">لا توجد إيرادات</p>
              )}
              <hr />
              <div className="flex justify-between font-bold text-emerald-700 pt-1">
                <span>إجمالي الإيرادات</span>
                <span>{Number(profitLoss?.total_revenue || 0).toLocaleString('ar-SA')}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-amber-600" /> تكلفة المبيعات
            </h2>
            <div className="space-y-2">
              {(profitLoss?.cogs || []).map((c) => (
                <div key={c.id} className="flex justify-between py-1">
                  <span className="text-gray-700">{c.name}</span>
                  <span className="font-medium">{Number(c.amount || 0).toLocaleString('ar-SA')}</span>
                </div>
              ))}
              {(!profitLoss?.cogs || profitLoss.cogs.length === 0) && (
                <p className="text-gray-400 text-sm">لا توجد تكاليف</p>
              )}
              <hr />
              <div className="flex justify-between font-bold text-amber-700 pt-1">
                <span>إجمالي تكلفة المبيعات</span>
                <span>{Number(profitLoss?.total_cogs || 0).toLocaleString('ar-SA')}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-red-600" /> المصروفات التشغيلية
            </h2>
            <div className="space-y-2">
              {(profitLoss?.expenses || []).map((e) => (
                <div key={e.id} className="flex justify-between py-1">
                  <span className="text-gray-700">{e.name}</span>
                  <span className="font-medium">{Number(e.amount || 0).toLocaleString('ar-SA')}</span>
                </div>
              ))}
              {(!profitLoss?.expenses || profitLoss.expenses.length === 0) && (
                <p className="text-gray-400 text-sm">لا توجد مصروفات</p>
              )}
              <hr />
              <div className="flex justify-between font-bold text-red-700 pt-1">
                <span>إجمالي المصروفات التشغيلية</span>
                <span>{Number(profitLoss?.total_expenses || 0).toLocaleString('ar-SA')}</span>
              </div>
            </div>
          </div>

          <div className="card bg-emerald-50 border border-emerald-200">
            <div className="flex justify-between items-center">
              <span className="text-lg font-bold text-emerald-800">صافي الربح / الخسارة</span>
              <span className={`text-2xl font-bold ${(profitLoss?.net_profit || 0) >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {Number(profitLoss?.net_profit || 0).toLocaleString('ar-SA')}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
