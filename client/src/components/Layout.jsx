import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'

const pageTitles = {
  '/': 'لوحة التحكم',
  '/pos': 'نقطة البيع',
  '/inventory': 'المخزون',
  '/hr': 'الموارد البشرية',
  '/accounting': 'المحاسبة',
  '/recipes': 'الوصفات',
  '/tables': 'الطاولات',
  '/suppliers': 'الموردون',
  '/crm': 'العملاء',
  '/delivery': 'التوصيل',
  '/reports': 'التقارير',
  '/kds': 'شاشة المطبخ',
}

export default function Layout() {
  const location = useLocation()
  const title = pageTitles[location.pathname] || 'نظام إدارة المطعم'

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 lg:mr-0 mr-0">
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 lg:px-6 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-800">{title}</h1>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white text-sm font-bold">
              م
            </div>
            <span className="text-sm text-gray-600 hidden sm:block">المدير</span>
          </div>
        </header>
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
