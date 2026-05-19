import { useState, useEffect } from 'react'
import { Heart, Plus, Users, Award, Send } from 'lucide-react'
import { getCustomers, createCustomer, getLoyaltyTiers, getCampaigns } from '../../utils/api'
import DataTable from '../../components/DataTable'
import StatCard from '../../components/StatCard'
import Modal from '../../components/Modal'
import FormField from '../../components/FormField'
import LoadingSpinner from '../../components/LoadingSpinner'
import toast from 'react-hot-toast'

export default function CRMPage() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '' })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    getCustomers()
      .then(setCustomers)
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
      await createCustomer(form)
      toast.success('تمت إضافة العميل')
      setShowModal(false)
      setForm({ name: '', phone: '', email: '', address: '' })
      const updated = await getCustomers()
      setCustomers(updated)
    } catch (err) {
      setErrors({ submit: err.message })
    }
  }

  const columns = [
    { accessor: 'name', label: 'الاسم' },
    { accessor: 'phone', label: 'الهاتف' },
    { accessor: 'email', label: 'البريد الإلكتروني' },
    {
      key: 'loyalty',
      label: 'نقاط الولاء',
      render: (row) => (
        <span className="text-amber-600 font-medium">{row.loyaltyPoints || 0}</span>
      ),
    },
    {
      key: 'tier',
      label: 'المستوى',
      render: (row) => {
        const tiers = { gold: 'ذهبي', silver: 'فضي', bronze: 'برونزي', regular: 'عادي' }
        return (
          <span className="text-sm">{tiers[row.loyaltyTier] || 'عادي'}</span>
        )
      },
    },
  ]

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard icon={Users} label="إجمالي العملاء" value={customers.length} color="emerald" />
        <StatCard icon={Award} label="مستويات الولاء" value={3} color="amber" />
        <StatCard icon={Send} label="الحملات" value={0} color="blue" />
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-gray-800">العملاء</h2>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          إضافة عميل
        </button>
      </div>

      <DataTable columns={columns} data={customers} searchable />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="إضافة عميل جديد" size="md"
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
            <FormField label="البريد الإلكتروني" name="email" type="email" value={form.email} onChange={handleChange} />
          </div>
          <FormField label="العنوان" name="address" value={form.address} onChange={handleChange} />
        </form>
      </Modal>
    </div>
  )
}
