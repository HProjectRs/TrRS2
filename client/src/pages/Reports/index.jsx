import { useState } from 'react'
import { BarChart3, Download, TrendingUp, DollarSign, Package, AlertTriangle } from 'lucide-react'
import StatCard from '../../components/StatCard'
import DataTable from '../../components/DataTable'
import { exportReport } from '../../utils/api'
import toast from 'react-hot-toast'

export default function ReportsPage() {
  const [period, setPeriod] = useState('today')

  const handleExport = async (type) => {
    try {
      const blob = await exportReport(type, 'pdf')
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${type}-report.pdf`
      a.click()
      window.URL.revokeObjectURL(url)
      toast.success('تم تصدير التقرير')
    } catch {}
  }

  const reportSections = [
    {
      title: 'تقارير المبيعات',
      reports: [
        { label: 'المبيعات اليومية', icon: TrendingUp, color: 'emerald' },
        { label: 'المبيعات الشهرية', icon: BarChart3, color: 'blue' },
        { label: 'المبيعات حسب الصنف', icon: Package, color: 'purple' },
        { label: 'المبيعات حسب القناة', icon: DollarSign, color: 'green' },
        { label: 'أوقات الذروة', icon: TrendingUp, color: 'amber' },
      ],
    },
    {
      title: 'التقارير المالية',
      reports: [
        { label: 'تكلفة البضاعة المباعة', icon: DollarSign, color: 'red' },
        { label: 'التكاليف الأولية', icon: DollarSign, color: 'purple' },
        { label: 'تقرير الهدر', icon: AlertTriangle, color: 'amber' },
        { label: 'تحليل التباين', icon: BarChart3, color: 'blue' },
      ],
    },
    {
      title: 'تقارير الأداء',
      reports: [
        { label: 'أداء الموظفين', icon: Package, color: 'emerald' },
      ],
    },
  ]

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <StatCard icon={BarChart3} label="إجمالي المبيعات" value="٠ ر.س" color="emerald" />
        <StatCard icon={TrendingUp} label="متوسط الفاتورة" value="٠ ر.س" color="blue" />
        <StatCard icon={Package} label="تكلفة البضاعة" value="٠ ر.س" color="amber" />
        <StatCard icon={DollarSign} label="صافي الربح" value="٠ ر.س" color="green" />
      </div>

      <div className="mb-6">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="text-lg font-bold text-gray-800">التقارير</h2>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="select-field w-auto"
          >
            <option value="today">اليوم</option>
            <option value="week">هذا الأسبوع</option>
            <option value="month">هذا الشهر</option>
            <option value="year">هذا العام</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reportSections.map((section) => (
          <div key={section.title} className="card">
            <h3 className="font-bold text-gray-800 mb-4 pb-3 border-b border-gray-200">
              {section.title}
            </h3>
            <div className="space-y-2">
              {section.reports.map((report) => (
                <div
                  key={report.label}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() => handleExport(report.label)}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg bg-${report.color}-50 text-${report.color}-600`}>
                      <report.icon className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium">{report.label}</span>
                  </div>
                  <Download className="w-4 h-4 text-gray-400" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
