import { useState, useEffect } from 'react';
import {
  BarChart3, TrendingUp, DollarSign, Users, PieChart,
  Download, FileText, FileSpreadsheet, Loader2, Calendar,
  RefreshCw, Clock, Package, AlertTriangle, Scale,
  Briefcase, Wallet, Percent, Coins
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getSalesDaily, getSalesMonthly, getSalesByItem, getSalesByChannel, getSalesPeakHours,
  getCOGSReport, getWasteReport, getVarianceReport, getPrimeCost,
  getEmployeePerformance, getProfitLoss, exportReport
} from '../../utils/api';

const reportTabs = [
  { id: 'sales', label: 'المبيعات', icon: TrendingUp },
  { id: 'costs', label: 'التكاليف', icon: Coins },
  { id: 'employees', label: 'الموظفين', icon: Users },
  { id: 'financial', label: 'التقارير المالية', icon: Wallet },
];

const channelColors = ['bg-emerald-500', 'bg-blue-500', 'bg-amber-500'];
const channelLabels = { dine_in: 'داخلي', takeaway: 'تيك أواي', delivery: 'توصيل' };

export default function ReportsDashboard() {
  const [activeTab, setActiveTab] = useState('sales');
  const [startDate, setStartDate] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(null);

  const [salesData, setSalesData] = useState(null);
  const [salesByItem, setSalesByItem] = useState([]);
  const [salesByChannel, setSalesByChannel] = useState([]);
  const [peakHours, setPeakHours] = useState([]);
  const [cogs, setCogs] = useState([]);
  const [waste, setWaste] = useState([]);
  const [variance, setVariance] = useState([]);
  const [primeCost, setPrimeCost] = useState(null);
  const [employeePerf, setEmployeePerf] = useState([]);
  const [profitLoss, setProfitLoss] = useState(null);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [
        dailyRes, monthlyRes, itemRes, channelRes, peakRes,
        cogsRes, wasteRes, varianceRes, primeRes,
        empRes, plRes
      ] = await Promise.all([
        getSalesDaily(startDate, endDate),
        getSalesMonthly(new Date(startDate).getFullYear()),
        getSalesByItem(),
        getSalesByChannel(),
        getSalesPeakHours(),
        getCOGSReport(startDate, endDate),
        getWasteReport(),
        getVarianceReport(),
        getPrimeCost(),
        getEmployeePerformance(),
        getProfitLoss(startDate, endDate),
      ]);
      if (dailyRes.success) setSalesData(dailyRes.data);
      if (monthlyRes.success) setSalesData((prev) => ({ ...prev, monthly: monthlyRes.data }));
      if (itemRes.success) setSalesByItem(itemRes.data || []);
      if (channelRes.success) setSalesByChannel(channelRes.data || []);
      if (peakRes.success) setPeakHours(peakRes.data || []);
      if (cogsRes.success) setCogs(cogsRes.data || []);
      if (wasteRes.success) setWaste(wasteRes.data || []);
      if (varianceRes.success) setVariance(varianceRes.data || []);
      if (primeRes.success) setPrimeCost(primeRes.data);
      if (empRes.success) setEmployeePerf(empRes.data || []);
      if (plRes.success) setProfitLoss(plRes.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const res = await exportReport(activeTab, format);
      if (res.success) {
        toast.success(`تم تصدير التقرير بصيغة ${format.toUpperCase()}`);
      }
    } catch (err) {
      console.log('Export placeholder:', activeTab, format);
      toast.success(`تصدير ${format.toUpperCase()} - محاكاة`);
    } finally {
      setExporting(null);
    }
  };

  const maxChannel = Math.max(...salesByChannel.map((c) => c.total || 0), 1);
  const maxPeak = Math.max(...peakHours.map((p) => p.count || 0), 1);
  const maxItem = Math.max(...salesByItem.map((i) => i.total || 0), 1);

  const renderSalesTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">المبيعات اليومية / الشهرية</h3>
          {salesData ? (
            <div className="flex items-end gap-2 h-48">
              {(Array.isArray(salesData) ? salesData : salesData.daily || []).slice(0, 31).map((d, i) => {
                const allVals = (Array.isArray(salesData) ? salesData : salesData.daily || []).map((x) => x.total || 0);
                const max = Math.max(...allVals, 1);
                const pct = ((d.total || 0) / max) * 100;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] text-gray-500">{Number(d.total || 0).toFixed(0)}</span>
                    <div className="w-full bg-emerald-500 rounded-t transition-all" style={{ height: `${Math.max(pct, 2)}%` }} />
                    <span className="text-[10px] text-gray-400">{d.label || d.date || i + 1}</span>
                  </div>
                );
              })}
            </div>
          ) : <p className="text-gray-400 text-center py-8">لا توجد بيانات</p>}
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">المبيعات حسب القناة</h3>
          {salesByChannel.length > 0 ? (
            <div className="space-y-4">
              {salesByChannel.map((ch, i) => {
                const pct = (ch.total / maxChannel) * 100;
                return (
                  <div key={ch.channel || i}>
                    <div className="flex justify-between text-sm mb-1">
                      <span>{channelLabels[ch.channel] || ch.channel}</span>
                      <span className="font-medium">{Number(ch.total || 0).toFixed(2)} د.ج ({((ch.total / salesByChannel.reduce((a, b) => a + (b.total || 0), 0)) * 100).toFixed(1)}%)</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-4">
                      <div className={`${channelColors[i]} h-4 rounded-full transition-all`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <p className="text-gray-400 text-center py-8">لا توجد بيانات</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">
            <TrendingUp className="w-5 h-5 inline text-emerald-500 ml-1" />
            الأكثر مبيعاً
          </h3>
          <div className="table-container">
            <table className="data-table">
              <thead><tr><th>الصنف</th><th>الكمية</th><th>الإجمالي</th></tr></thead>
              <tbody>
                {salesByItem.filter((i) => i.total > 0).sort((a, b) => (b.total || 0) - (a.total || 0)).slice(0, 10).map((item) => (
                  <tr key={item.id || item.name}>
                    <td className="font-medium">{item.name}</td>
                    <td>{item.quantity ?? 0}</td>
                    <td>{Number(item.total || 0).toFixed(2)} د.ج</td>
                  </tr>
                ))}
                {salesByItem.length === 0 && <tr><td colSpan={3} className="text-center text-gray-400 py-4">لا تنتائج</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">ساعات الذروة</h3>
          {peakHours.length > 0 ? (
            <div className="flex items-end gap-2 h-40">
              {peakHours.map((p, i) => {
                const pct = (p.count / maxPeak) * 100;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] text-gray-500">{p.count}</span>
                    <div className="w-full bg-amber-500 rounded-t transition-all" style={{ height: `${Math.max(pct, 2)}%` }} />
                    <span className="text-[10px] text-gray-400">{p.hour || i}</span>
                  </div>
                );
              })}
            </div>
          ) : <p className="text-gray-400 text-center py-8">لا توجد بيانات</p>}
        </div>
      </div>
    </div>
  );

  const renderCostsTab = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">تقرير تكلفة البضاعة المباعة (COGS)</h3>
          <div className="table-container">
            <table className="data-table">
              <thead><tr><th>الصنف</th><th>التكلفة</th></tr></thead>
              <tbody>
                {cogs.length === 0 ? (
                  <tr><td colSpan={2} className="text-center text-gray-400 py-8">لا توجد بيانات</td></tr>
                ) : cogs.map((c, i) => (
                  <tr key={c.id || i}>
                    <td>{c.name || c.item_name || c.ingredient_name || '—'}</td>
                    <td>{Number(c.cost || c.total_cost || 0).toFixed(2)} د.ج</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" /> تحليل الهدر
          </h3>
          <div className="table-container">
            <table className="data-table">
              <thead><tr><th>سبب الهدر</th><th>التكلفة</th></tr></thead>
              <tbody>
                {waste.length === 0 ? (
                  <tr><td colSpan={2} className="text-center text-gray-400 py-8">لا توجد بيانات</td></tr>
                ) : waste.map((w, i) => (
                  <tr key={w.id || i}>
                    <td>{w.reason || w.name || '—'}</td>
                    <td className="text-red-600">{Number(w.cost || w.total_cost || 0).toFixed(2)} د.ج</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <Scale className="w-5 h-5 text-blue-500" /> تحليل الفروقات (نظري vs فعلي)
          </h3>
          <div className="table-container">
            <table className="data-table">
              <thead><tr><th>الصنف</th><th>الاستهلاك النظري</th><th>الاستهلاك الفعلي</th><th>الفرق</th></tr></thead>
              <tbody>
                {variance.length === 0 ? (
                  <tr><td colSpan={4} className="text-center text-gray-400 py-8">لا توجد بيانات</td></tr>
                ) : variance.map((v, i) => (
                  <tr key={v.id || i}>
                    <td>{v.name || v.item_name || '—'}</td>
                    <td>{Number(v.theoretical || 0).toFixed(2)}</td>
                    <td>{Number(v.actual || 0).toFixed(2)}</td>
                    <td className={Number(v.difference || 0) > 0 ? 'text-red-600 font-medium' : 'text-emerald-600 font-medium'}>
                      {Number(v.difference || 0).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">تحليل التكلفة الأولية</h3>
          {primeCost ? (
            <div className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg space-y-3">
                <div className="flex justify-between"><span className="text-gray-500">تكلفة البضاعة (COGS)</span><span className="font-medium">{Number(primeCost.cogs || 0).toFixed(2)} د.ج</span></div>
                <div className="flex justify-between"><span className="text-gray-500">تكلفة العمالة</span><span className="font-medium">{Number(primeCost.labor || 0).toFixed(2)} د.ج</span></div>
                <div className="flex justify-between border-t pt-2"><span className="font-semibold">التكلفة الأولية الإجمالية</span><span className="font-bold text-emerald-600">{Number(primeCost.total || (primeCost.cogs + primeCost.labor) || 0).toFixed(2)} د.ج</span></div>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="flex justify-between"><span className="text-gray-500">المبيعات</span><span className="font-medium">{Number(primeCost.sales || 0).toFixed(2)} د.ج</span></div>
                <div className="flex justify-between mt-2"><span className="text-gray-500">نسبة التكلفة الأولية</span><span className="font-bold">{primeCost.sales ? ((primeCost.total / primeCost.sales) * 100).toFixed(1) : 0}%</span></div>
              </div>
            </div>
          ) : <p className="text-gray-400 text-center py-8">لا توجد بيانات</p>}
        </div>
      </div>
    </div>
  );

  const renderEmployeesTab = () => (
    <div className="card">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">أداء الموظفين</h3>
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>الموظف</th>
              <th>المبيعات</th>
              <th>عدد الطلبات</th>
              <th>متوسط الفاتورة</th>
            </tr>
          </thead>
          <tbody>
            {employeePerf.length === 0 ? (
              <tr><td colSpan={4} className="text-center text-gray-400 py-8">لا توجد بيانات</td></tr>
            ) : employeePerf.map((e, i) => (
              <tr key={e.id || i}>
                <td className="font-medium">{e.name || e.employee_name || '—'}</td>
                <td>{Number(e.sales || e.total_sales || 0).toFixed(2)} د.ج</td>
                <td>{e.orders || e.order_count || 0}</td>
                <td>{Number(e.avg_bill || e.average_bill || 0).toFixed(2)} د.ج</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderFinancialTab = () => (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">ملخص الأرباح والخسائر</h3>
        {profitLoss ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <div className="p-4 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">الإيرادات</p><p className="text-xl font-bold text-gray-800">{Number(profitLoss.revenue || 0).toFixed(2)} د.ج</p></div>
            <div className="p-4 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">تكلفة البضاعة</p><p className="text-xl font-bold text-red-600">{Number(profitLoss.cogs || 0).toFixed(2)} د.ج</p></div>
            <div className="p-4 bg-gray-50 rounded-lg"><p className="text-sm text-gray-500">مصاريف التشغيل</p><p className="text-xl font-bold text-amber-600">{Number(profitLoss.operating_expenses || 0).toFixed(2)} د.ج</p></div>
            <div className="p-4 bg-emerald-50 rounded-lg"><p className="text-sm text-gray-500">صافي الربح</p><p className="text-xl font-bold text-emerald-600">{Number(profitLoss.net_profit || 0).toFixed(2)} د.ج</p></div>
          </div>
        ) : <p className="text-gray-400 text-center py-4">لا توجد بيانات</p>}
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">المؤشرات الرئيسية</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'نسبة تكلفة الطعام', value: profitLoss?.food_cost_pct, color: 'text-amber-600', icon: Percent },
            { label: 'نسبة تكلفة العمالة', value: profitLoss?.labor_cost_pct, color: 'text-blue-600', icon: Percent },
            { label: 'نسبة التكلفة الأولية', value: profitLoss?.prime_cost_pct, color: 'text-purple-600', icon: Percent },
            { label: 'صافي الربح %', value: profitLoss?.net_profit_pct, color: 'text-emerald-600', icon: Percent },
          ].map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.label} className="p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                  <Icon className="w-4 h-4" /> {m.label}
                </div>
                <p className={`text-2xl font-bold ${m.color}`}>
                  {m.value != null ? `${Number(m.value).toFixed(1)}%` : '—'}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6 space-y-6" dir="rtl">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-gray-800">التقارير</h1>
        <button onClick={fetchAll} className="btn-secondary flex items-center gap-2">
          <RefreshCw className="w-4 h-4" /> تحديث
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 shadow-sm border">
          <Calendar className="w-4 h-4 text-gray-400" />
          <input type="date" className="text-sm border-0 bg-transparent focus:ring-0" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <span className="text-gray-400">—</span>
          <input type="date" className="text-sm border-0 bg-transparent focus:ring-0" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
        <button onClick={fetchAll} className="btn-primary text-sm px-4 py-2">عرض</button>
      </div>

      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg overflow-x-auto">
        {reportTabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === t.id ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-500">تصدير:</span>
        {['pdf', 'excel', 'csv'].map((fmt) => (
          <button
            key={fmt}
            onClick={() => handleExport(fmt)}
            disabled={exporting === fmt}
            className="btn-secondary text-xs flex items-center gap-1 px-3 py-1.5"
          >
            {exporting === fmt ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
            {fmt === 'pdf' ? 'PDF' : fmt === 'excel' ? 'Excel' : 'CSV'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <>
          {activeTab === 'sales' && renderSalesTab()}
          {activeTab === 'costs' && renderCostsTab()}
          {activeTab === 'employees' && renderEmployeesTab()}
          {activeTab === 'financial' && renderFinancialTab()}
        </>
      )}
    </div>
  );
}
