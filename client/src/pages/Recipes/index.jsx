import { useState, useEffect } from 'react'
import { ChefHat, Plus } from 'lucide-react'
import { getRecipes, createRecipe } from '../../utils/api'
import DataTable from '../../components/DataTable'
import StatCard from '../../components/StatCard'
import Modal from '../../components/Modal'
import FormField from '../../components/FormField'
import LoadingSpinner from '../../components/LoadingSpinner'
import toast from 'react-hot-toast'

export default function RecipesPage() {
  const [recipes, setRecipes] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', category: '', cost: 0, price: 0 })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    getRecipes()
      .then(setRecipes)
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
      await createRecipe(form)
      toast.success('تمت إضافة الوصفة')
      setShowModal(false)
      setForm({ name: '', category: '', cost: 0, price: 0 })
      const updated = await getRecipes()
      setRecipes(updated)
    } catch (err) {
      setErrors({ submit: err.message })
    }
  }

  const columns = [
    { accessor: 'name', label: 'الوصفة' },
    { accessor: 'category', label: 'التصنيف' },
    { accessor: 'cost', label: 'التكلفة', render: (row) => `${(row.cost || 0).toFixed(2)} ر.س` },
    { accessor: 'price', label: 'سعر البيع', render: (row) => `${(row.price || 0).toFixed(2)} ر.س` },
    {
      key: 'profit',
      label: 'الربح',
      render: (row) => {
        const profit = (row.price || 0) - (row.cost || 0)
        const margin = row.price > 0 ? ((profit / row.price) * 100).toFixed(1) : 0
        return (
          <span className={profit > 0 ? 'text-green-600' : 'text-red-600'}>
            {profit.toFixed(2)} ر.س ({margin}%)
          </span>
        )
      },
    },
  ]

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard icon={ChefHat} label="إجمالي الوصفات" value={recipes.length} color="emerald" />
        <StatCard icon={ChefHat} label="متوسط التكلفة" value={`${(recipes.reduce((s, r) => s + (r.cost || 0), 0) / (recipes.length || 1)).toFixed(2)} ر.س`} color="blue" />
        <StatCard icon={ChefHat} label="متوسط الربح" value={`${(recipes.reduce((s, r) => s + (r.price || 0) - (r.cost || 0), 0) / (recipes.length || 1)).toFixed(2)} ر.س`} color="green" />
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-gray-800">الوصفات</h2>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          إضافة وصفة
        </button>
      </div>

      <DataTable columns={columns} data={recipes} searchable />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="إضافة وصفة جديدة" size="md"
        footer={
          <>
            <button onClick={handleSubmit} className="btn-primary">حفظ</button>
            <button onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          <FormField label="اسم الوصفة" name="name" value={form.name} onChange={handleChange} required />
          <FormField label="التصنيف" name="category" type="select" value={form.category} onChange={handleChange}
            options={[
              { value: 'مقبلات', label: 'مقبلات' },
              { value: 'رئيسي', label: 'رئيسي' },
              { value: 'حلويات', label: 'حلويات' },
              { value: 'مشروبات', label: 'مشروبات' },
            ]}
          />
          <div className="grid grid-cols-2 gap-4">
            <FormField label="تكلفة الإنتاج" name="cost" type="number" value={form.cost} onChange={handleChange} />
            <FormField label="سعر البيع" name="price" type="number" value={form.price} onChange={handleChange} />
          </div>
        </form>
      </Modal>
    </div>
  )
}
