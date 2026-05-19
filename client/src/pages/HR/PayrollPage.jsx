import { useState, useEffect } from 'react';
import {
  Calculator, Wallet, ChevronDown, ChevronUp, Download,
  DollarSign, Loader2, CheckCircle, X, Users, Building2, Briefcase
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getPayroll, calculatePayroll, paySalary, getPayrollSummary
} from '../../utils/api';

const months = [
  { value: 1, label: 'يناير' }, { value: 2, label: 'فبراير' }, { value: 3, label: 'مارس' },
  { value: 4, label: 'أبريل' }, { value: 5, label: 'مايو' }, { value: 6, label: 'يونيو' },
  { value: 7, label: 'يوليو' }, { value: 8, label: 'أغسطس' }, { value: 9, label: 'سبتمبر' },
  { value: 10, label: 'أكتوبر' }, { value: 11, label: 'نوفمبر' }, { value: 12, label: 'ديسمبر' },
];

export default function PayrollPage() {
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [payroll, setPayroll] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [expandedRows, setExpandedRows] = useState({});

  const fetchPayroll = async () => {
    setLoading(true);
    try {
      const [payRes, sumRes] = await Promise.all([
        getPayroll(month, year),
        getPayrollSummary(month, year),
      ]);
      if (payRes.success) setPayroll(payRes.data || []);
      if (sumRes.success) setSummary(sumRes.data);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPayroll(); }, [month, year]);

  const handleCalculate = async () => {
    setCalculating(true);
    try {
      const res = await calculatePayroll(month, year);
      if (res.success) {
        toast.success('تم احتساب الرواتب');
        fetchPayroll();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setCalculating(false);
    }
  };

  const handlePay = async (id) => {
    try {
      const res = await paySalary(id);
      if (res.success) {
        toast.success('تم صرف الراتب');
        fetchPayroll();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {}
  };

  const handlePayAll = async () => {
    const unpaid = payroll.filter((p) => p.status !== 'paid');
    if (unpaid.length === 0) { toast('جميع الرواتب مدفوعة'); return; }
    for (const p of unpaid) {
      await paySalary(p.id);
    }
    toast.success('تم صرف جميع الرواتب');
    fetchPayroll();
  };

  const toggleRow = (id) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const breakdownFields = (p) => [
    { label: 'الراتب الأساسي', value: p.base_salary },
    { label: 'علاوة خبرة', value: p.bonus_experience },
    { label: 'علاوة مسمى', value: p.bonus_position },
    { label: 'علاوة أداء', value: p.bonus_performance },
    { label: 'علاوة نقل', value: p.bonus_transport },
    { label: 'علاوة سكن', value: p.bonus_housing },
    { label: 'علاوة إنتاجية', value: p.bonus_productivity },
    { label: 'علاوة وردية ليلية', value: p.bonus_night_shift },
    { label: 'ساعات إضافي', value: p.overtime_hours ? `${p.overtime_hours} × ${p.overtime_rate}` : null },
    { label: 'قيمة الساعات الإضافية', value: p.overtime_amount },
    { label: 'خصم CNAS (9%)', value: p.cnas_deduction },
    { label: 'خصم IRG', value: p.irg_deduction },
    { label: 'خصم غيابات', value: p.absence_deduction },
    { label: 'خصم سلف', value: p.advance_deduction },
  ];

  const totalBonuses = (p) => {
    return (p.bonus_experience || 0) + (p.bonus_position || 0) + (p.bonus_performance || 0) +
      (p.bonus_transport || 0) + (p.bonus_housing || 0) + (p.bonus_productivity || 0) + (p.bonus_night_shift || 0);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <Wallet className="w-6 h-6 text-emerald-600" /> إدارة الرواتب
        </h1>
        <div className="flex items-center gap-3">
          <button onClick={handleCalculate} disabled={calculating} className="btn-primary flex items-center gap-2">
            {calculating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />}
            احتساب الرواتب
          </button>
        </div>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="input">
          {months.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
        <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className="input w-24" />
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card flex items-center gap-4">
            <div className="p-3 rounded-lg bg-emerald-100"><DollarSign className="w-6 h-6 text-emerald-600" /></div>
            <div>
              <p className="text-sm text-gray-500">إجمالي الرواتب</p>
              <p className="text-xl font-bold text-gray-800">{Number(summary.total_salaries || 0).toLocaleString('ar-SA')} ر.س</p>
            </div>
          </div>
          <div className="card flex items-center gap-4">
            <div className="p-3 rounded-lg bg-blue-100"><Building2 className="w-6 h-6 text-blue-600" /></div>
            <div>
              <p className="text-sm text-gray-500">إجمالي CNAS صاحب العمل</p>
              <p className="text-xl font-bold text-gray-800">{Number(summary.total_employer_cnas || 0).toLocaleString('ar-SA')} ر.س</p>
            </div>
          </div>
          <div className="card flex items-center gap-4">
            <div className="p-3 rounded-lg bg-violet-100"><Briefcase className="w-6 h-6 text-violet-600" /></div>
            <div>
              <p className="text-sm text-gray-500">إجمالي تكلفة العمالة</p>
              <p className="text-xl font-bold text-gray-800">{Number(summary.total_labor_cost || 0).toLocaleString('ar-SA')} ر.س</p>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button onClick={handlePayAll} className="btn-secondary flex items-center gap-2">
          <CheckCircle className="w-4 h-4" /> صرف الكل
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th></th>
                <th>الموظف</th>
                <th>الأساسي</th>
                <th>المنح</th>
                <th>الإضافي</th>
                <th>CNAS</th>
                <th>IRG</th>
                <th>الخصومات</th>
                <th>الصافي</th>
                <th>الحالة</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {payroll.map((p) => (
                <>
                  <tr key={p.id} className="cursor-pointer hover:bg-gray-50" onClick={() => toggleRow(p.id)}>
                    <td>
                      {expandedRows[p.id] ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </td>
                    <td className="font-medium">{p.employee_name || p.employee?.name || '—'}</td>
                    <td>{Number(p.base_salary || 0).toLocaleString('ar-SA')}</td>
                    <td>{Number(totalBonuses(p)).toLocaleString('ar-SA')}</td>
                    <td>{Number(p.overtime_amount || 0).toLocaleString('ar-SA')}</td>
                    <td>{Number(p.cnas_deduction || 0).toLocaleString('ar-SA')}</td>
                    <td>{Number(p.irg_deduction || 0).toLocaleString('ar-SA')}</td>
                    <td>{Number((p.absence_deduction || 0) + (p.advance_deduction || 0)).toLocaleString('ar-SA')}</td>
                    <td className="font-bold text-emerald-700">{Number(p.net_salary || 0).toLocaleString('ar-SA')}</td>
                    <td>
                      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${p.status === 'paid' ? 'status-paid' : 'status-pending'}`}>
                        {p.status === 'paid' ? 'مدفوع' : 'غير مدفوع'}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        {p.status !== 'paid' && (
                          <button onClick={() => handlePay(p.id)} className="btn-primary text-xs py-1 px-2 !bg-emerald-600">
                            صرف الراتب
                          </button>
                        )}
                        <button className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="تحميل كشف الراتب">
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expandedRows[p.id] && (
                    <tr key={`detail-${p.id}`}>
                      <td colSpan={11} className="bg-gray-50 p-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          <div className="card bg-white">
                            <h4 className="font-semibold text-gray-700 mb-3">تفاصيل الراتب</h4>
                            <table className="w-full text-sm">
                              <tbody>
                                {breakdownFields(p).map((f, i) => (
                                  f.label && (
                                    <tr key={i}>
                                      <td className="py-1 text-gray-500">{f.label}</td>
                                      <td className="py-1 text-left font-medium" dir="ltr">
                                        {f.value != null ? `${Number(f.value).toLocaleString('ar-SA')} ر.س` : '—'}
                                      </td>
                                    </tr>
                                  )
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <div className="card bg-white">
                            <h4 className="font-semibold text-gray-700 mb-3">ملخص</h4>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className="text-gray-500">إجمالي المنح</span>
                                <span className="font-medium">{Number(totalBonuses(p)).toLocaleString('ar-SA')} ر.س</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-500">إجمالي الإضافي</span>
                                <span className="font-medium">{Number(p.overtime_amount || 0).toLocaleString('ar-SA')} ر.س</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-500">إجمالي الخصومات</span>
                                <span className="font-medium text-red-600">
                                  {Number((p.cnas_deduction || 0) + (p.irg_deduction || 0) + (p.absence_deduction || 0) + (p.advance_deduction || 0)).toLocaleString('ar-SA')} ر.س
                                </span>
                              </div>
                              <hr />
                              <div className="flex justify-between text-base font-bold">
                                <span className="text-gray-700">صافي الراتب</span>
                                <span className="text-emerald-700">{Number(p.net_salary || 0).toLocaleString('ar-SA')} ر.س</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
              {payroll.length === 0 && (
                <tr><td colSpan={11} className="text-center text-gray-400 py-8">لا توجد بيانات رواتب</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
