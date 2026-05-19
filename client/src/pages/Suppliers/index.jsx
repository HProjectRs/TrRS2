import { useState, useEffect } from 'react'
import { Truck, Plus, Star, ShoppingCart } from 'lucide-react'
import { getSuppliers, createSupplier, getPurchaseOrders, createPurchaseOrder } from '../../utils/api'
import DataTable from '../../components/DataTable'
import StatCard from '../../components/StatCard'
import Modal from '../../components/Modal'
import FormField from '../../components/FormField'
import LoadingSpinner from '../../components/LoadingSpinner'
import toast from 'react-hot-toast'

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', contactName: '', phone: '', email: '', address: '' })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    getSuppliers()
      .then(setSuppliers)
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
      await createSupplier(form)
      toast.success('تمت إضافة المورد')
      setShowModal(false)
      setForm({ name: '', contactName: '', phone: '', email: '', address: '' })
      const updated = await getSuppliers()
      setSuppliers(updated)
    } catch (err) {
      setErrors({ submit: err.message })
    }
  }

  const columns = [
    { accessor: 'name', label: 'المورد' },
    { accessor: 'contactName', label: 'جهة الاتصال' },
    { accessor: 'phone', label: 'الهاتف' },
    { accessor: 'email', label: 'البريد الإلكتروني' },
    {
      key: 'rating',
      label: 'التقييم',
      render: (row) => (
        <div className="flex items-center gap-1">
          <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
          <span className="text-sm">{row.rating || 0}</span>
        </div>
      ),
    },
  ]

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard icon={Truck} label="إجمالي الموردين" value={suppliers.length} color="emerald" />
        <StatCard icon={ShoppingCart} label="أوامر الشراء" value={0} color="blue" />
        <StatCard icon={Star} label="متوسط التقييم" value={suppliers.length > 0 ? (suppliers.reduce((s, su) => s + (su.rating || 0), 0) / suppliers.length).toFixed(1) : 0} color="amber" />
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-gray-800">الموردون</h2>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          إضافة مورد
        </button>
      </div>

      <DataTable columns={columns} data={suppliers} searchable />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="إضافة مورد جديد" size="md"
        footer={
          <>
            <button onClick={handleSubmit} className="btn-primary">حفظ</button>
            <button onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          <FormField label="اسم المورد" name="name" value={form.name} onChange={handleChange} required />
          <FormField label="جهة الاتصال" name="contactName" value={form.contactName} onChange={handleChange} />
          <div className="grid grid-cols-2 gap-4">
            <FormField label="الهاتف" name="phone" type="tel" value={form.phone} onChange={handleChange} />
            <FormField label="البريد الإلكتروني" name="email" type="email" value={form.email} onChange={handleChange} />
          </div>
          <FormField label="العنوان" name="address" value={form.address} onChange={handleChange} />
        </form>
      </Modal>
    </div>
  )
}
