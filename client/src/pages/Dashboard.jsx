import { useState, useEffect, useCallback } from 'react'
import { DollarSign, ShoppingCart, Package, TrendingUp, Clock, AlertTriangle, Percent } from 'lucide-react'
import StatCard from '../components/StatCard'
import { getDashboard, getSalesDaily, getLowStockAlerts } from '../utils/api'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [chartData, setChartData] = useState([])
  const [lowStockItems, setLowStockItems] = useState([])

  const fetchData = useCallback(() => {
    getDashboard().then((res) => {
      setData(res.data)
    }).catch(() => {})

    const today = new Date()
    const dates = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      dates.push(d.toISOString().split('T')[0])
    }

    getSalesDaily(dates[0], dates[dates.length - 1]).then((res) => {
      if (res.data?.daily) {
        const map = {}
        for (const r of res.data.daily) map[r.date] = r.total_sales
        setChartData(dates.map((d) => ({ date: d, sales: map[d] || 0 })))
      }
    }).catch(() => {})

    getLowStockAlerts().then((res) => {
      if (Array.isArray(res.data)) setLowStockItems(res.data.slice(0, 5))
      else if (Array.isArray(res)) setLowStockItems(res.slice(0, 5))
    }).catch(() => {})
  }, [])

  useEffect(() => {
    fetchData()
    setLoading(false)
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [fetchData])

  const d = data || {}
  const primeCostPct = (parseFloat(d.food_cost_pct) || 0) + (parseFloat(d.labor_cost_pct) || 0)

  const stats = [
    { label: 'مبيعات اليوم', value: d.today_sales ? `${Number(d.today_sales).toLocaleString('ar-SA')} ر.س` : '٠ ر.س', icon: DollarSign, color: 'emerald', trend: null },
    { label: 'طلبات اليوم', value: d.today_orders || 0, icon: ShoppingCart, color: 'blue', trend: null },
    { label: 'متوسط الفاتورة', value: d.avg_ticket ? `${Number(d.avg_ticket).toLocaleString('ar-SA')} ر.س` : '٠ ر.س', icon: TrendingUp, color: 'purple', trend: null },
    { label: 'المخزون المنخفض', value: d.low_stock_items || 0, icon: Package, color: 'amber', trend: null },
  ]

  const percentageCards = [
    { label: 'تكلفة الطعام', value: `${d.food_cost_pct || 0}%`, icon: Percent, color: 'rose' },
    { label: 'تكلفة العمالة', value: `${d.labor_cost_pct || 0}%`, icon: Clock, color: 'orange' },
    { label: 'التكلفة الأولية', value: `${primeCostPct.toFixed(2)}%`, icon: AlertTriangle, color: 'red' },
  ]

  const maxSales = Math.max(...chartData.map((c) => c.sales), 1)

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {percentageCards.map((s) => (
          <div key={s.label} className="card flex items-center gap-3">
            <div className={`p-3 rounded-lg bg-${s.color}-100`}>
              <s.icon className={`w-5 h-5 text-${s.color}-600`} />
            </div>
            <div>
              <p className="text-xs text-gray-500">{s.label}</p>
              <p className="text-lg font-bold">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="card lg:col-span-2">
          <h3 className="font-bold text-gray-800 mb-4">المبيعات آخر 7 أيام</h3>
          <div className="flex items-end gap-2" style={{ height: 160 }}>
            {chartData.map((c) => (
              <div key={c.date} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full bg-emerald-500 rounded-t transition-all duration-500"
                  style={{ height: `${(c.sales / maxSales) * 140}px`, minHeight: c.sales > 0 ? 4 : 0 }}
                  title={`${c.date}: ${c.sales} ر.س`}
                />
                <span className="text-[10px] text-gray-500 -rotate-45 origin-left whitespace-nowrap">
                  {c.date.slice(5)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="font-bold text-gray-800 mb-4">حالة الطاولات</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-sm text-gray-600">مشغولة</span>
              <span className="text-lg font-bold text-amber-600">{d.tables?.occupied || 0}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-sm text-gray-600">متاحة</span>
              <span className="text-lg font-bold text-emerald-600">{d.tables?.available || 0}</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-sm text-gray-600">الإجمالي</span>
              <span className="text-lg font-bold">{d.tables?.total || 0}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card lg:col-span-2">
          <h3 className="font-bold text-gray-800 mb-4">أحدث الطلبات</h3>
          {loading ? (
            <div className="spinner mx-auto" />
          ) : (
            <div className="space-y-3">
              {d.recent_orders?.length > 0 ? (
                d.recent_orders.map((order) => (
                  <div key={order.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                    <div>
                      <p className="text-sm font-medium">طلب #{order.order_number || order.id}</p>
                      <p className="text-xs text-gray-500">{new Date(order.created_at).toLocaleString('ar-SA')}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-400">طاولة {order.table_number || '-'}</span>
                      <span className="text-sm font-bold">{order.total_amount} ر.س</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-gray-400 text-center py-4">لا توجد طلبات حديثة</p>
              )}
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="font-bold text-gray-800 mb-4">المخزون المنخفض</h3>
          {lowStockItems.length > 0 ? (
            <div className="space-y-3">
              {lowStockItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span className="text-sm">{item.name}</span>
                  </div>
                  <span className="text-sm text-rose-600 font-bold">{item.current_stock || 0}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 text-center py-4">لا توجد عناصر منخفضة</p>
          )}
        </div>
      </div>
    </div>
  )
}
