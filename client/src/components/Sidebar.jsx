import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  Receipt,
  ChefHat,
  Grid3x3,
  Truck,
  Heart,
  Bike,
  BarChart3,
  Menu,
  X,
  UtensilsCrossed,
  Monitor,
} from 'lucide-react'

const navItems = [
  { to: '/', label: 'لوحة التحكم', icon: LayoutDashboard },
  { to: '/pos', label: 'نقطة البيع', icon: ShoppingCart },
  { to: '/inventory', label: 'المخزون', icon: Package },
  { to: '/hr', label: 'الموارد البشرية', icon: Users },
  { to: '/accounting', label: 'المحاسبة', icon: Receipt },
  { to: '/recipes', label: 'الوصفات', icon: ChefHat },
  { to: '/tables', label: 'الطاولات', icon: Grid3x3 },
  { to: '/suppliers', label: 'الموردون', icon: Truck },
  { to: '/crm', label: 'العملاء', icon: Heart },
  { to: '/delivery', label: 'التوصيل', icon: Bike },
  { to: '/reports', label: 'التقارير', icon: BarChart3 },
  { to: '/kds', label: 'شاشة المطبخ', icon: Monitor },
]

export default function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-emerald-50 text-emerald-700'
        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
    }`

  return (
    <>
      <button
        className="lg:hidden fixed top-4 right-4 z-50 p-2 bg-white rounded-lg shadow-md"
        onClick={() => setMobileOpen(true)}
      >
        <Menu className="w-6 h-6 text-gray-700" />
      </button>

      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 right-0 z-40 h-full w-64 bg-white border-l border-gray-200 transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static ${
          mobileOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-4 h-16 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="w-6 h-6 text-emerald-600" />
            <span className="text-lg font-bold text-gray-800">نظام إدارة المطعم</span>
          </div>
          <button
            className="lg:hidden p-1 text-gray-500 hover:text-gray-700"
            onClick={() => setMobileOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1 overflow-y-auto" style={{ height: 'calc(100% - 64px)' }}>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={linkClass}
              onClick={() => setMobileOpen(false)}
            >
              <item.icon className="w-5 h-5" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  )
}
