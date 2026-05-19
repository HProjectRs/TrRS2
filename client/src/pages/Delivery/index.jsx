import { useState, useEffect } from 'react'
import { Bike, Plus, MapPin, User } from 'lucide-react'
import { getDeliveryZones, getDrivers, getDeliveryOrders, createDriver, createDeliveryZone } from '../../utils/api'
import DataTable from '../../components/DataTable'
import StatCard from '../../components/StatCard'
import Modal from '../../components/Modal'
import FormField from '../../components/FormField'
import StatusBadge from '../../components/StatusBadge'
import LoadingSpinner from '../../components/LoadingSpinner'
import toast from 'react-hot-toast'

export default function DeliveryPage() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', vehicle: '' })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    getDeliveryOrders()
      .then(setOrders)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await createDriver(form)
      toast.success('تمت إضافة السائق')
      setShowModal(false)
      setForm({ name: '', phone: '', vehicle: '' })
    } catch (err) {
      setErrors({ submit: err.message })
    }
  }

  const columns = [
    {
      key: 'orderNumber',
      label: 'رقم الطلب',
      render: (row) => <span className="font-medium">{row.orderNumber || '—'}</span>,
    },
    {
      key: 'customer',
      label: 'العميل',
      render: (row) => row.customer?.name || '—',
    },
    {
      key: 'driver',
      label: 'السائق',
      render: (row) => row.driver?.name || 'غير معين',
    },
    {
      key: 'status',
      label: 'الحالة',
      render: (row) => <StatusBadge status={row.status || 'pending'} />,
    },
    { accessor: 'total', label: 'المجموع', render: (row) => `${(row.total || 0).toFixed(2)} ر.س` },
  ]

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard icon={Bike} label="طلبات التوصيل" value={orders.length} color="emerald" />
        <StatCard icon={User} label="السائقون" value={0} color="blue" />
        <StatCard icon={MapPin} label="مناطق التوصيل" value={0} color="purple" />
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-gray-800">طلبات التوصيل</h2>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          إضافة سائق
        </button>
      </div>

      <DataTable columns={columns} data={orders} searchable />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="إضافة سائق جديد" size="md"
        footer={
          <>
            <button onClick={handleSubmit} className="btn-primary">حفظ</button>
            <button onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          <FormField label="الاسم" name="name" value={form.name} onChange={handleChange} required />
          <div className="grid grid-cols-2 gap-4">
            <FormField label="الهاتف" name="phone" type="tel" value={form.phone} onChange={handleChange} />
            <FormField label="المركبة" name="vehicle" value={form.vehicle} onChange={handleChange} />
          </div>
        </form>
      </Modal>
    </div>
  )
}
