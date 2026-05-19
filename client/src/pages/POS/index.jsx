import { useState } from 'react'
import { Search, Plus, Minus, ShoppingCart, X } from 'lucide-react'
import toast from 'react-hot-toast'

export default function POSPage() {
  const [cart, setCart] = useState([])
  const [search, setSearch] = useState('')

  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((i) => i._id === item._id)
      if (existing) {
        return prev.map((i) => (i._id === item._id ? { ...i, qty: i.qty + 1 } : i))
      }
      return [...prev, { ...item, qty: 1 }]
    })
  }

  const updateQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((i) => (i._id === id ? { ...i, qty: Math.max(0, i.qty + delta) } : i))
        .filter((i) => i.qty > 0)
    )
  }

  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0)

  const handlePay = () => {
    if (cart.length === 0) {
      toast.error('السلة فارغة')
      return
    }
    toast.success('تم إرسال الطلب')
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      <div className="flex-1">
        <div className="relative mb-4">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="ابحث عن صنف..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pr-10"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {menuItems.filter((i) => i.name.includes(search)).map((item) => (
            <button
              key={item._id}
              onClick={() => addToCart(item)}
              className="card-hover text-right"
            >
              <p className="font-bold text-gray-800">{item.name}</p>
              <p className="text-sm text-emerald-600 font-medium mt-1">{item.price} ر.س</p>
            </button>
          ))}
        </div>
      </div>

      <div className="w-full lg:w-80">
        <div className="card">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-200">
            <ShoppingCart className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold">الطلبية</h3>
            <span className="text-sm text-gray-500 mr-auto">{cart.length} صنف</span>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto mb-4">
            {cart.map((item) => (
              <div key={item._id} className="flex items-center gap-2">
                <div className="flex-1">
                  <p className="text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-gray-500">{item.price} ر.س</p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => updateQty(item._id, -1)} className="p-1 rounded hover:bg-gray-100">
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center text-sm font-medium">{item.qty}</span>
                  <button onClick={() => updateQty(item._id, 1)} className="p-1 rounded hover:bg-gray-100">
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
            {cart.length === 0 && (
              <p className="text-gray-400 text-center py-8">السلة فارغة</p>
            )}
          </div>

          <div className="pt-3 border-t border-gray-200">
            <div className="flex justify-between mb-4">
              <span className="font-bold text-lg">المجموع</span>
              <span className="font-bold text-lg">{total.toFixed(2)} ر.س</span>
            </div>
            <button onClick={handlePay} className="btn-primary w-full py-3 text-lg">
              إرسال الطلب
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

const menuItems = [
  { _id: '1', name: 'برجر لحم', price: 35 },
  { _id: '2', name: 'برجر دجاج', price: 30 },
  { _id: '3', name: 'بيتزا', price: 45 },
  { _id: '4', name: 'بطاطا مقلية', price: 12 },
  { _id: '5', name: 'سلطة', price: 18 },
  { _id: '6', name: 'مشروب غازي', price: 5 },
]
