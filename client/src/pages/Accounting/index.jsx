import { useState, useEffect } from 'react'
import { Receipt, Plus, BookOpen, Scale, TrendingDown } from 'lucide-react'
import { getChartOfAccounts, getTrialBalance, addAccount } from '../../utils/api'
import DataTable from '../../components/DataTable'
import StatCard from '../../components/StatCard'
import Modal from '../../components/Modal'
import FormField from '../../components/FormField'
import LoadingSpinner from '../../components/LoadingSpinner'
import toast from 'react-hot-toast'

export default function AccountingPage() {
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', type: 'asset', code: '' })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    getChartOfAccounts()
      .then(setAccounts)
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
      await addAccount(form)
      toast.success('تمت إضافة الحساب')
      setShowModal(false)
      setForm({ name: '', type: 'asset', code: '' })
      const updated = await getChartOfAccounts()
      setAccounts(updated)
    } catch (err) {
      setErrors({ submit: err.message })
    }
  }

  const columns = [
    { accessor: 'code', label: 'الرمز' },
    { accessor: 'name', label: 'اسم الحساب' },
    {
      accessor: 'type',
      label: 'النوع',
      render: (row) => {
        const labels = { asset: 'أصل', liability: 'خصم', equity: 'حقوق ملكية', revenue: 'إيراد', expense: 'مصروف' }
        return labels[row.type] || row.type
      },
    },
    {
      accessor: 'balance',
      label: 'الرصيد',
      render: (row) => `${(row.balance || 0).toFixed(2)} ر.س`,
    },
  ]

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <StatCard icon={BookOpen} label="عدد الحسابات" value={accounts.length} color="emerald" />
        <StatCard icon={Scale} label="ميزان المراجعة" value="متوازن" color="blue" />
        <StatCard icon={TrendingDown} label="الأرباح" value="٠ ر.س" color="green" />
        <StatCard icon={Receipt} label="الضرائب" value="٠ ر.س" color="amber" />
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-gray-800">دليل الحسابات</h2>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          إضافة حساب
        </button>
      </div>

      <DataTable columns={columns} data={accounts} searchable />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="إضافة حساب جديد" size="md"
        footer={
          <>
            <button onClick={handleSubmit} className="btn-primary">حفظ</button>
            <button onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          <FormField label="رمز الحساب" name="code" value={form.code} onChange={handleChange} required />
          <FormField label="اسم الحساب" name="name" value={form.name} onChange={handleChange} required />
          <FormField label="النوع" name="type" type="select" value={form.type} onChange={handleChange}
            options={[
              { value: 'asset', label: 'أصل' },
              { value: 'liability', label: 'خصم' },
              { value: 'equity', label: 'حقوق ملكية' },
              { value: 'revenue', label: 'إيراد' },
              { value: 'expense', label: 'مصروف' },
            ]}
          />
        </form>
      </Modal>
    </div>
  )
}
