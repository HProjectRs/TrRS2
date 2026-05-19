import { useState, useEffect } from 'react'
import { Package, Plus, AlertTriangle, Clock } from 'lucide-react'
import { getInventory, getLowStockAlerts, getExpiringAlerts, createItem } from '../../utils/api'
import DataTable from '../../components/DataTable'
import StatCard from '../../components/StatCard'
import Modal from '../../components/Modal'
import FormField from '../../components/FormField'
import LoadingSpinner from '../../components/LoadingSpinner'
import toast from 'react-hot-toast'

export default function InventoryPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', category: '', quantity: 0, unit: '', minStock: 0, price: 0 })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    getInventory()
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: '' }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await createItem(form)
      toast.success('تمت إضافة الصنف')
      setShowModal(false)
      setForm({ name: '', category: '', quantity: 0, unit: '', minStock: 0, price: 0 })
      const updated = await getInventory()
      setItems(updated)
    } catch (err) {
      setErrors({ submit: err.message })
    }
  }

  const columns = [
    { accessor: 'name', label: 'الصنف' },
    { accessor: 'category', label: 'التصنيف' },
    { accessor: 'quantity', label: 'الكمية' },
    { accessor: 'unit', label: 'الوحدة' },
    { accessor: 'minStock', label: 'الحد الأدنى' },
    {
      key: 'actions',
      label: '',
      render: () => (
        <button className="text-emerald-600 hover:text-emerald-800 text-sm font-medium">تعديل</button>
      ),
    },
  ]

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard icon={Package} label="إجمالي الأصناف" value={items.length} color="emerald" />
        <StatCard icon={AlertTriangle} label="مخزون منخفض" value={items.filter((i) => i.quantity <= i.minStock).length} color="amber" />
        <StatCard icon={Clock} label="منتهية الصلاحية" value={0} color="red" />
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-gray-800">المخزون</h2>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          إضافة صنف
        </button>
      </div>

      <DataTable columns={columns} data={items} searchable />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="إضافة صنف جديد" size="md"
        footer={
          <>
            <button onClick={handleSubmit} className="btn-primary">حفظ</button>
            <button onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          <FormField label="اسم الصنف" name="name" value={form.name} onChange={handleChange} required />
          <div className="grid grid-cols-2 gap-4">
            <FormField label="التصنيف" name="category" type="select" value={form.category} onChange={handleChange}
              options={[
                { value: 'خضروات', label: 'خضروات' },
                { value: 'لحوم', label: 'لحوم' },
                { value: 'مشروبات', label: 'مشروبات' },
                { value: 'مواد جافة', label: 'مواد جافة' },
                { value: 'ألبان', label: 'ألبان' },
              ]}
            />
            <FormField label="الوحدة" name="unit" type="select" value={form.unit} onChange={handleChange}
              options={[
                { value: 'كجم', label: 'كجم' },
                { value: 'لتر', label: 'لتر' },
                { value: 'حبة', label: 'حبة' },
                { value: 'علبة', label: 'علبة' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="الكمية" name="quantity" type="number" value={form.quantity} onChange={handleChange} />
            <FormField label="الحد الأدنى" name="minStock" type="number" value={form.minStock} onChange={handleChange} />
          </div>
          <FormField label="سعر الوحدة" name="price" type="number" value={form.price} onChange={handleChange} />
        </form>
      </Modal>
    </div>
  )
}
