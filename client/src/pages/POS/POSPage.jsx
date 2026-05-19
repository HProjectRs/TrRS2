import { useState, useEffect, useMemo } from 'react';
import {
  Search, Plus, Minus, Trash2, CreditCard, Banknote,
  Smartphone, QrCode, Check, Printer, RotateCcw,
  Loader2, X, Users, ChefHat, FileText
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getMenu, createOrder, processPayment } from '../../utils/api';

const CATEGORIES = [
  { key: 'all', label: 'كل الأصناف' },
  { key: 'drinks', label: 'مشروبات' },
  { key: 'appetizer', label: 'مقبلات' },
  { key: 'main', label: 'رئيسية' },
  { key: 'dessert', label: 'حلويات' },
];

const ORDER_TYPES = [
  { value: 'dine-in', label: 'داخلي' },
  { value: 'takeaway', label: 'تيك أواي' },
  { value: 'delivery', label: 'توصيل' },
];

const PAYMENT_METHODS = [
  { value: 'cash', label: 'نقدي', icon: Banknote },
  { value: 'card', label: 'بطاقة', icon: CreditCard },
  { value: 'mixed', label: 'مختلط', icon: Users },
  { value: 'qr', label: 'QR', icon: QrCode },
];

export default function POSPage() {
  const [menuItems, setMenuItems] = useState([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [cart, setCart] = useState([]);
  const [tableNumber, setTableNumber] = useState('');
  const [orderType, setOrderType] = useState('dine-in');
  const [notes, setNotes] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orderComplete, setOrderComplete] = useState(null);

  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [splitCount, setSplitCount] = useState(1);
  const [cashReceived, setCashReceived] = useState('');
  const [mixedCash, setMixedCash] = useState('');
  const [processingPayment, setProcessingPayment] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await getMenu();
        if (res.success) setMenuItems(res.data);
        else toast.error('فشل في تحميل القائمة');
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoadingMenu(false);
      }
    })();
  }, []);

  const filteredItems = useMemo(() => {
    let items = menuItems;
    if (activeCategory !== 'all') {
      items = items.filter((item) => item.category === activeCategory);
    }
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      items = items.filter((item) => item.name?.toLowerCase().includes(term));
    }
    return items;
  }, [menuItems, activeCategory, searchTerm]);

  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((ci) => ci.menu_item_id === item.id);
      if (existing) {
        return prev.map((ci) =>
          ci.menu_item_id === item.id ? { ...ci, qty: ci.qty + 1 } : ci
        );
      }
      return [...prev, { menu_item_id: item.id, name: item.name, price: Number(item.price), qty: 1 }];
    });
  };

  const updateQty = (itemId, delta) => {
    setCart((prev) =>
      prev
        .map((ci) =>
          ci.menu_item_id === itemId ? { ...ci, qty: Math.max(1, ci.qty + delta) } : ci
        )
        .filter((ci) => ci.qty > 0)
    );
  };

  const removeFromCart = (itemId) => {
    setCart((prev) => prev.filter((ci) => ci.menu_item_id !== itemId));
  };

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, ci) => sum + ci.price * ci.qty, 0);
  }, [cart]);

  const handleSubmitOrder = async () => {
    if (cart.length === 0) {
      toast.error('الرجاء إضافة أصناف إلى الطلب');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        table_number: tableNumber || null,
        order_type: orderType,
        notes,
        items: cart.map((ci) => ({ menu_item_id: ci.menu_item_id, quantity: ci.qty, price: ci.price })),
      };
      const res = await createOrder(payload);
      if (res.success) {
        toast.success('تم إنشاء الطلب بنجاح');
        setShowPayment(true);
      } else {
        toast.error(res.error || 'فشل في إنشاء الطلب');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayment = async () => {
    setProcessingPayment(true);
    try {
      const payload = {
        method: paymentMethod,
        split_count: splitCount,
      };
      if (paymentMethod === 'cash') {
        payload.amount_received = parseFloat(cashReceived) || 0;
      }
      if (paymentMethod === 'mixed') {
        payload.cash_amount = parseFloat(mixedCash) || 0;
        payload.card_amount = cartTotal - (parseFloat(mixedCash) || 0);
      }
      const res = await processPayment('current', payload);
      if (res.success) {
        toast.success('تم الدفع بنجاح');
        setOrderComplete({
          total: cartTotal,
          method: paymentMethod,
          change: paymentMethod === 'cash' ? (parseFloat(cashReceived) || 0) - cartTotal : 0,
        });
      } else {
        toast.error(res.error || 'فشل في معالجة الدفع');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setProcessingPayment(false);
    }
  };

  const resetOrder = () => {
    setCart([]);
    setTableNumber('');
    setOrderType('dine-in');
    setNotes('');
    setShowPayment(false);
    setOrderComplete(null);
    setPaymentMethod('cash');
    setSplitCount(1);
    setCashReceived('');
    setMixedCash('');
  };

  const handlePrint = () => {
    window.print();
  };

  const change = paymentMethod === 'cash' ? (parseFloat(cashReceived) || 0) - cartTotal : 0;
  const splitAmount = splitCount > 0 ? cartTotal / splitCount : cartTotal;

  if (orderComplete) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 p-6">
        <div className="card max-w-md w-full text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
            <Check className="w-8 h-8 text-emerald-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800">تم إتمام الطلب بنجاح</h2>
          <div className="print-area space-y-2">
            <p className="text-gray-600">المبلغ الإجمالي: <span className="font-bold text-lg">{orderComplete.total.toFixed(2)} ر.س</span></p>
            <p className="text-gray-600">طريقة الدفع: {PAYMENT_METHODS.find((m) => m.value === orderComplete.method)?.label}</p>
            {orderComplete.change > 0 && (
              <p className="text-gray-600">الباقي: <span className="font-bold text-emerald-600">{orderComplete.change.toFixed(2)} ر.س</span></p>
            )}
          </div>
          <div className="flex gap-3 justify-center no-print">
            <button onClick={handlePrint} className="btn-primary flex items-center gap-2">
              <Printer className="w-4 h-4" /> طباعة الفاتورة
            </button>
            <button onClick={resetOrder} className="btn-secondary flex items-center gap-2">
              <RotateCcw className="w-4 h-4" /> طلب جديد
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex overflow-hidden bg-gray-50">
      {/* Left - Menu */}
      <div className="w-2/5 flex flex-col border-l border-gray-200 bg-white">
        <div className="p-4 border-b border-gray-200">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="بحث..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input-field pr-10"
            />
          </div>
        </div>
        <div className="flex gap-2 p-4 border-b border-gray-200 overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              onClick={() => setActiveCategory(cat.key)}
              className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors ${
                activeCategory === cat.key
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {loadingMenu ? (
            <div className="flex justify-center pt-8">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            </div>
          ) : filteredItems.length === 0 ? (
            <p className="text-gray-400 text-center pt-8">لا توجد أصناف</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => addToCart(item)}
                  className="card-hover text-right p-3 hover:border-emerald-300"
                >
                  <p className="font-medium text-gray-800">{item.name}</p>
                  <p className="text-emerald-600 font-bold mt-1">{Number(item.price).toFixed(2)} ر.س</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Middle - Cart */}
      <div className="w-1/3 flex flex-col border-l border-gray-200 bg-white">
        <div className="p-4 border-b border-gray-200 space-y-3">
          <div className="flex gap-2">
            <select
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              className="select-field flex-1"
            >
              <option value="">اختر الطاولة</option>
              {Array.from({ length: 20 }, (_, i) => (
                <option key={i + 1} value={i + 1}>طاولة {i + 1}</option>
              ))}
            </select>
            <select
              value={orderType}
              onChange={(e) => setOrderType(e.target.value)}
              className="select-field flex-1"
            >
              {ORDER_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <p className="text-gray-400 text-center pt-8">الرجاء إضافة أصناف</p>
          ) : (
            cart.map((ci) => (
              <div key={ci.menu_item_id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-800 truncate">{ci.name}</p>
                  <p className="text-sm text-gray-500">{Number(ci.price * ci.qty).toFixed(2)} ر.س</p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => updateQty(ci.menu_item_id, 1)} className="p-1 hover:bg-gray-200 rounded">
                    <Plus className="w-4 h-4 text-emerald-600" />
                  </button>
                  <span className="w-8 text-center font-medium">{ci.qty}</span>
                  <button onClick={() => updateQty(ci.menu_item_id, -1)} className="p-1 hover:bg-gray-200 rounded">
                    <Minus className="w-4 h-4 text-gray-500" />
                  </button>
                </div>
                <button onClick={() => removeFromCart(ci.menu_item_id)} className="p-1 hover:bg-red-100 rounded">
                  <Trash2 className="w-4 h-4 text-red-500" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="p-4 border-t border-gray-200 space-y-3">
          <textarea
            placeholder="ملاحظات..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-field resize-none h-16"
          />
          <div className="flex items-center justify-between">
            <span className="text-gray-600">الإجمالي:</span>
            <span className="text-xl font-bold text-emerald-600">{cartTotal.toFixed(2)} ر.س</span>
          </div>
          <button
            onClick={handleSubmitOrder}
            disabled={submitting || cart.length === 0}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ChefHat className="w-4 h-4" />
            )}
            إتمام الطلب
          </button>
        </div>
      </div>

      {/* Right - Payment */}
      <div className="w-1/4 bg-white p-4 flex flex-col">
        {!showPayment ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-400 text-center">أتمم الطلب لعرض خيارات الدفع</p>
          </div>
        ) : (
          <>
            <h3 className="text-lg font-bold text-gray-800 mb-4">الدفع</h3>
            <div className="space-y-4 flex-1">
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-600">الإجمالي:</span>
                <span className="text-xl font-bold text-emerald-600">{cartTotal.toFixed(2)} ر.س</span>
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-1">تقسيم الفاتورة</label>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-gray-400" />
                  <input
                    type="number"
                    min={1}
                    value={splitCount}
                    onChange={(e) => setSplitCount(Math.max(1, parseInt(e.target.value) || 1))}
                    className="input-field w-20"
                  />
                  <span className="text-sm text-gray-500">أشخاص</span>
                  {splitCount > 1 && (
                    <span className="text-sm text-gray-500">= {splitAmount.toFixed(2)} ر.س/شخص</span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-600 mb-2">طريقة الدفع</label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((pm) => {
                    const Icon = pm.icon;
                    return (
                      <button
                        key={pm.value}
                        onClick={() => setPaymentMethod(pm.value)}
                        className={`flex items-center gap-2 p-3 rounded-lg border transition-colors ${
                          paymentMethod === pm.value
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                            : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="text-sm">{pm.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentMethod === 'cash' && (
                <div>
                  <label className="block text-sm text-gray-600 mb-1">المبلغ المستلم</label>
                  <input
                    type="number"
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                    placeholder="أدخل المبلغ"
                    className="input-field"
                  />
                  {parseFloat(cashReceived) >= cartTotal && (
                    <p className="text-sm text-emerald-600 mt-1">
                      الباقي: {(parseFloat(cashReceived) - cartTotal).toFixed(2)} ر.س
                    </p>
                  )}
                </div>
              )}

              {paymentMethod === 'mixed' && (
                <div>
                  <label className="block text-sm text-gray-600 mb-1">المبلغ نقداً</label>
                  <input
                    type="number"
                    value={mixedCash}
                    onChange={(e) => setMixedCash(e.target.value)}
                    placeholder="أدخل المبلغ النقدي"
                    className="input-field"
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    البطاقة: {Math.max(0, cartTotal - (parseFloat(mixedCash) || 0)).toFixed(2)} ر.س
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={handlePayment}
              disabled={processingPayment}
              className="btn-primary w-full flex items-center justify-center gap-2 mt-4"
            >
              {processingPayment ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              تأكيد الدفع
            </button>
          </>
        )}
      </div>
    </div>
  );
}
