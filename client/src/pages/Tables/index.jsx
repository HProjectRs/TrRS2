import { useState, useEffect } from 'react'
import { Grid3x3, Plus, Users, Clock } from 'lucide-react'
import { getTables, createTable, updateTableStatus } from '../../utils/api'
import Modal from '../../components/Modal'
import FormField from '../../components/FormField'
import StatCard from '../../components/StatCard'
import StatusBadge from '../../components/StatusBadge'
import LoadingSpinner from '../../components/LoadingSpinner'
import toast from 'react-hot-toast'

export default function TablesPage() {
  const [tables, setTables] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ number: '', capacity: 2, location: '' })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    getTables()
      .then(setTables)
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
      await createTable(form)
      toast.success('تمت إضافة الطاولة')
      setShowModal(false)
      setForm({ number: '', capacity: 2, location: '' })
      const updated = await getTables()
      setTables(updated)
    } catch (err) {
      setErrors({ submit: err.message })
    }
  }

  const toggleStatus = async (table) => {
    const newStatus = table.status === 'available' ? 'occupied' : 'available'
    try {
      await updateTableStatus(table._id, newStatus)
      toast.success(`تم تغيير حالة الطاولة ${table.number}`)
      const updated = await getTables()
      setTables(updated)
    } catch {}
  }

  const available = tables.filter((t) => t.status === 'available').length
  const occupied = tables.filter((t) => t.status === 'occupied').length

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard icon={Grid3x3} label="إجمالي الطاولات" value={tables.length} color="emerald" />
        <StatCard icon={Users} label="متاحة" value={available} color="green" />
        <StatCard icon={Clock} label="مشغولة" value={occupied} color="red" />
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-gray-800">الطاولات</h2>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          إضافة طاولة
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {tables.map((table) => (
          <button
            key={table._id}
            onClick={() => toggleStatus(table)}
            className={`card-hover text-center p-4 ${
              table.status === 'occupied' ? 'border-purple-300 bg-purple-50' : 'border-green-300 bg-green-50'
            }`}
          >
            <p className="text-xl font-bold text-gray-800 mb-1">{table.number}</p>
            <p className="text-xs text-gray-500 mb-2">{table.capacity} أشخاص</p>
            <StatusBadge status={table.status} />
          </button>
        ))}
        {tables.length === 0 && (
          <p className="col-span-full text-center py-12 text-gray-400">لا توجد طاولات</p>
        )}
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="إضافة طاولة جديدة" size="md"
        footer={
          <>
            <button onClick={handleSubmit} className="btn-primary">حفظ</button>
            <button onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          <FormField label="رقم الطاولة" name="number" value={form.number} onChange={handleChange} required />
          <FormField label="عدد المقاعد" name="capacity" type="number" value={form.capacity} onChange={handleChange} />
          <FormField label="الموقع" name="location" type="select" value={form.location} onChange={handleChange}
            options={[
              { value: 'داخلي', label: 'داخلي' },
              { value: 'خارجي', label: 'خارجي' },
              { value: 'فip', label: 'VIP' },
            ]}
          />
        </form>
      </Modal>
    </div>
  )
}
