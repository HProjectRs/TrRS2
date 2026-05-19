const statusColors = {
  paid: 'bg-green-100 text-green-800',
  completed: 'bg-green-100 text-green-800',
  active: 'bg-green-100 text-green-800',
  confirmed: 'bg-green-100 text-green-800',
  available: 'bg-green-100 text-green-800',
  delivered: 'bg-green-100 text-green-800',
  free: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
  expired: 'bg-red-100 text-red-800',
  failed: 'bg-red-100 text-red-800',
  pending: 'bg-amber-100 text-amber-800',
  waiting: 'bg-amber-100 text-amber-800',
  draft: 'bg-amber-100 text-amber-800',
  preparing: 'bg-blue-100 text-blue-800',
  'in-progress': 'bg-blue-100 text-blue-800',
  occupied: 'bg-purple-100 text-purple-800',
  busy: 'bg-purple-100 text-purple-800',
  inactive: 'bg-gray-100 text-gray-600',
}

const arabicLabels = {
  paid: 'مدفوع',
  completed: 'مكتمل',
  active: 'نشط',
  confirmed: 'مؤكد',
  available: 'متاح',
  delivered: 'تم التوصيل',
  free: 'فارغ',
  cancelled: 'ملغي',
  expired: 'منتهي',
  failed: 'فشل',
  pending: 'قيد الانتظار',
  waiting: 'انتظار',
  draft: 'مسودة',
  preparing: 'قيد التحضير',
  'in-progress': 'قيد التنفيذ',
  occupied: 'مشغول',
  busy: 'مشغول',
  inactive: 'غير نشط',
}

export default function StatusBadge({ status, type }) {
  const colorClass = statusColors[status] || statusColors.pending
  const label = arabicLabels[status] || status

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colorClass}`}
    >
      {label}
    </span>
  )
}
