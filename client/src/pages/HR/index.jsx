import { useState, useEffect } from 'react'
import { Users, Plus, Calendar, DollarSign } from 'lucide-react'
import { getEmployees, createEmployee, getAttendance, getPayroll } from '../../utils/api'
import DataTable from '../../components/DataTable'
import StatCard from '../../components/StatCard'
import Modal from '../../components/Modal'
import FormField from '../../components/FormField'
import LoadingSpinner from '../../components/LoadingSpinner'
import toast from 'react-hot-toast'

export default function HRPage() {
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', position: '', phone: '', salary: 0, email: '' })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    getEmployees()
      .then(setEmployees)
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
      await createEmployee(form)
      toast.success('تمت إضافة الموظف')
      setShowModal(false)
      setForm({ name: '', position: '', phone: '', salary: 0, email: '' })
      const updated = await getEmployees()
      setEmployees(updated)
    } catch (err) {
      setErrors({ submit: err.message })
    }
  }

  const columns = [
    { accessor: 'name', label: 'الاسم' },
    { accessor: 'position', label: 'الوظيفة' },
    { accessor: 'phone', label: 'الهاتف' },
    { accessor: 'email', label: 'البريد الإلكتروني' },
    {
      accessor: 'salary',
      label: 'الراتب',
      render: (row) => `${row.salary} ر.س`,
    },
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
        <StatCard icon={Users} label="إجمالي الموظفين" value={employees.length} color="emerald" />
        <StatCard icon={Calendar} label="الحضور اليوم" value={0} color="blue" />
        <StatCard icon={DollarSign} label="كشوف الرواتب" value={`${employees.reduce((s, e) => s + (e.salary || 0), 0).toLocaleString()} ر.س`} color="purple" />
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-gray-800">الموظفون</h2>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          إضافة موظف
        </button>
      </div>

      <DataTable columns={columns} data={employees} searchable />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="إضافة موظف جديد" size="md"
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
            <FormField label="الوظيفة" name="position" value={form.position} onChange={handleChange} required />
            <FormField label="الهاتف" name="phone" type="tel" value={form.phone} onChange={handleChange} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="البريد الإلكتروني" name="email" type="email" value={form.email} onChange={handleChange} />
            <FormField label="الراتب" name="salary" type="number" value={form.salary} onChange={handleChange} />
          </div>
        </form>
      </Modal>
    </div>
  )
}
