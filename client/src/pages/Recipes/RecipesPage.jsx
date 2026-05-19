import { useState, useEffect, useMemo } from 'react';
import {
  Plus, Edit3, Trash2, ChevronDown, ChevronUp,
  Calculator, RefreshCw, Loader2, X, DollarSign, ChefHat
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getRecipes, getInventory, getSubRecipes,
  createRecipe, updateRecipe, deleteRecipe, recalculateRecipeCost, recalculateAllRecipeCosts
} from '../../utils/api';

const CATEGORIES = [
  { value: '', label: 'الكل' },
  { value: 'main', label: 'رئيسية' },
  { value: 'appetizer', label: 'مقبلات' },
  { value: 'dessert', label: 'حلويات' },
  { value: 'drinks', label: 'مشروبات' },
];

const emptyRecipe = {
  name: '', category: 'main', selling_price: 0, notes: '', ingredients: [],
};

export default function RecipesPage() {
  const [recipes, setRecipes] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [subRecipes, setSubRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyRecipe);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [recipesRes, menuRes, subRes] = await Promise.all([
        getRecipes(),
        getInventory(),
        getSubRecipes(),
      ]);
      if (recipesRes.success) setRecipes(recipesRes.data || []);
      if (menuRes.success) setMenuItems(menuRes.data || []);
      if (subRes.success) setSubRecipes(subRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredRecipes = useMemo(() => {
    if (!categoryFilter) return recipes;
    return recipes.filter((r) => r.category === categoryFilter);
  }, [recipes, categoryFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      ...emptyRecipe,
      ingredients: [{ type: 'item', id: '', name: '', quantity: 1, unit: 'قطعة' }],
    });
    setShowModal(true);
  };

  const openEdit = (recipe) => {
    setEditing(recipe);
    setForm({
      name: recipe.name || '',
      category: recipe.category || 'main',
      selling_price: recipe.selling_price || 0,
      notes: recipe.notes || '',
      ingredients: (recipe.ingredients || []).map((ing) => ({
        id: ing.inventory_item_id || ing.sub_recipe_id || '',
        name: ing.item_name || ing.sub_recipe_name || '',
        quantity: ing.quantity || 1,
        unit: ing.unit || 'قطعة',
        type: ing.inventory_item_id ? 'item' : 'sub-recipe',
      })),
    });
    setShowModal(true);
  };

  const addIngredient = () => {
    setForm((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, { type: 'item', id: '', name: '', quantity: 1, unit: 'قطعة' }],
    }));
  };

  const removeIngredient = (idx) => {
    setForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== idx),
    }));
  };

  const updateIngredient = (idx, field, value) => {
    setForm((prev) => {
      const updated = [...prev.ingredients];
      updated[idx] = { ...updated[idx], [field]: value };
      if (field === 'id' && value) {
        if (updated[idx].type === 'item') {
          const item = menuItems.find((m) => m.id == value);
          if (item) {
            updated[idx].name = item.name;
            updated[idx].unit = item.unit;
          }
        } else {
          const sub = subRecipes.find((s) => s.id == value);
          if (sub) {
            updated[idx].name = sub.name;
            updated[idx].unit = sub.unit || 'قطعة';
          }
        }
      }
      return { ...prev, ingredients: updated };
    });
  };

  const handleSave = async () => {
    if (!form.name) { toast.error('الاسم مطلوب'); return; }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        category: form.category,
        selling_price: Number(form.selling_price),
        notes: form.notes,
        ingredients: form.ingredients.map((ing) => ({
          inventory_item_id: ing.type === 'item' ? ing.id : null,
          sub_recipe_id: ing.type === 'sub-recipe' ? ing.id : null,
          quantity: Number(ing.quantity),
          unit: ing.unit,
        })),
      };
      let res;
      if (editing) {
        res = await updateRecipe(editing.id, payload);
      } else {
        res = await createRecipe(payload);
      }
      if (res.success) {
        toast.success(editing ? 'تم التحديث' : 'تمت الإضافة');
        setShowModal(false);
        fetchData();
      } else {
        toast.error(res.error || 'فشل الحفظ');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('هل أنت متأكد من حذف هذه الوصفة؟')) return;
    try {
      const res = await deleteRecipe(id);
      if (res.success) { toast.success('تم الحذف'); fetchData(); }
      else toast.error(res.error || 'فشل الحذف');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRecalculate = async (id) => {
    try {
      const res = await recalculateRecipeCost(id);
      if (res.success) {
        toast.success('تم إعادة حساب التكلفة');
        fetchData();
      } else toast.error(res.error || 'فشل إعادة الحساب');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const foodCostColor = (costPct) => {
    if (costPct === 0) return 'text-gray-500';
    if (costPct < 30) return 'text-green-600';
    if (costPct <= 35) return 'text-yellow-500';
    return 'text-red-600';
  };

  useEffect(() => {
    if (!loading && recipes.length > 0) {
      const highCost = recipes.filter((r) => {
        const c = Number(r.cost_price || r.cost || 0);
        const p = Number(r.selling_price || 0);
        return p > 0 && (c / p) * 100 > 35;
      });
      if (highCost.length > 0) {
        toast(`⚠️ ${highCost.length} وصفة تتجاوز نسبة تكلفة الطعام 35%`, { duration: 5000 });
      }
    }
  }, [loading, recipes]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">إدارة الوصفات</h1>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة وصفة
        </button>
      </div>

      <div className="flex gap-2 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            onClick={() => setCategoryFilter(cat.value)}
            className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors ${
              categoryFilter === cat.value
                ? 'bg-emerald-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <div></div>
        <button
          onClick={async () => {
            try {
              const res = await recalculateAllRecipeCosts();
              if (res.success) {
                toast.success(`تم تحديث تكاليف ${res.data.count} وصفة`);
                fetchData();
              } else toast.error(res.error || 'فشل التحديث');
            } catch (err) { toast.error(err.message); }
          }}
          className="btn-primary flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" /> تحديث التكاليف
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          </div>
        ) : filteredRecipes.length === 0 ? (
          <p className="text-gray-400 text-center py-12">لا توجد وصفات</p>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>الفئة</th>
                  <th>سعر البيع</th>
                  <th>التكلفة</th>
                  <th>هامش الربح</th>
                  <th>تكلفة الطعام %</th>
                  <th>الحالة</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecipes.map((recipe) => {
                  const cost = Number(recipe.total_cost || recipe.cost || 0);
                  const price = Number(recipe.selling_price || 0);
                  const costPct = price > 0 ? (cost / price) * 100 : 0;
                  const margin = price - cost;
                  return (
                    <>
                      <tr
                        key={recipe.id}
                        className="cursor-pointer"
                        onClick={() => setExpandedId(expandedId === recipe.id ? null : recipe.id)}
                      >
                        <td className="font-medium">{recipe.name}</td>
                        <td>{CATEGORIES.find((c) => c.value === recipe.category)?.label || recipe.category}</td>
                        <td>{price.toFixed(2)} ر.س</td>
                        <td>{cost.toFixed(2)} ر.س</td>
                        <td>{margin.toFixed(2)} ر.س</td>
                        <td className={foodCostColor(costPct)}>
                          {costPct.toFixed(1)}%
                        </td>
                        <td>
                          <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                            recipe.is_active !== false ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                          }`}>
                            {recipe.is_active !== false ? 'نشط' : 'غير نشط'}
                          </span>
                        </td>
                        <td>
                          <div className="flex gap-1">
                            <button onClick={(e) => { e.stopPropagation(); openEdit(recipe); }} className="p-1.5 hover:bg-blue-100 rounded text-blue-600" title="تعديل">
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); handleRecalculate(recipe.id); }} className="p-1.5 hover:bg-amber-100 rounded text-amber-600" title="إعادة حساب التكلفة">
                              <Calculator className="w-4 h-4" />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); handleDelete(recipe.id); }} className="p-1.5 hover:bg-red-100 rounded text-red-600" title="حذف">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expandedId === recipe.id && (
                        <tr key={`${recipe.id}-details`}>
                          <td colSpan={8} className="bg-gray-50 px-6 py-4">
                            <div className="flex items-center gap-2 mb-3">
                              <ChevronUp className="w-4 h-4 text-gray-400" />
                              <span className="text-sm font-medium text-gray-600">المكونات:</span>
                            </div>
                                  {recipe.ingredients && recipe.ingredients.length > 0 ? (
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="border-b border-gray-200">
                                    <th className="text-right py-1 px-2">المكون</th>
                                    <th className="text-right py-1 px-2">النوع</th>
                                    <th className="text-right py-1 px-2">الكمية</th>
                                    <th className="text-right py-1 px-2">الوحدة</th>
                                    <th className="text-right py-1 px-2">هدر %</th>
                                    <th className="text-right py-1 px-2">كمية الشراء</th>
                                    <th className="text-right py-1 px-2">التكلفة</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {recipe.ingredients.map((ing, idx) => {
                                    const wastePct = ing.waste_percent || 0;
                                    const purchaseQty = wastePct >= 100 ? ing.quantity : (ing.quantity || 0) / (1 - wastePct / 100);
                                    return (
                                      <tr key={idx}>
                                        <td className="py-1 px-2">{ing.item_name || ing.sub_recipe_name || '—'}</td>
                                        <td className="py-1 px-2">{ing.inventory_item_id ? 'مادة خام' : 'وصفة فرعية'}</td>
                                        <td className="py-1 px-2">{ing.quantity}</td>
                                        <td className="py-1 px-2">{ing.unit}</td>
                                        <td className="py-1 px-2">{wastePct > 0 ? `${wastePct}%` : '—'}</td>
                                        <td className="py-1 px-2">{purchaseQty.toFixed(3)}</td>
                                        <td className="py-1 px-2">{Number(ing.cost || 0).toFixed(2)} ر.س</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            ) : (
                              <p className="text-gray-400 text-sm">لا توجد مكونات</p>
                            )}
                            {recipe.notes && (
                              <p className="mt-2 text-sm text-gray-500">
                                <span className="font-medium">ملاحظات:</span> {recipe.notes}
                              </p>
                            )}
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="card w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-800">{editing ? 'تعديل وصفة' : 'إضافة وصفة'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">الاسم</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">الفئة</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="select-field">
                    {CATEGORIES.filter((c) => c.value).map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">سعر البيع</label>
                  <input type="number" step="0.01" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} className="input-field" />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => {
                      const total = form.ingredients.reduce((sum, ing) => sum + (ing.cost || 0) * ing.quantity, 0);
                      toast.success(`التكلفة المقدرة: ${total.toFixed(2)} ر.س`);
                    }}
                    className="btn-secondary text-sm flex items-center gap-1"
                  >
                    <Calculator className="w-4 h-4" /> حساب التكلفة
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">ملاحظات</label>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field resize-none h-16" />
              </div>

              <div className="border-t border-gray-200 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">المكونات</span>
                  <button onClick={addIngredient} className="btn-secondary text-xs py-1 px-2">+ إضافة مكون</button>
                </div>
                {form.ingredients.map((ing, idx) => (
                  <div key={idx} className="flex gap-2 items-start mb-2 bg-gray-50 p-2 rounded-lg">
                    <div className="flex-1">
                      <select
                        value={ing.type}
                        onChange={(e) => updateIngredient(idx, 'type', e.target.value)}
                        className="select-field text-xs mb-1"
                      >
                        <option value="item">مادة خام</option>
                        <option value="sub-recipe">وصفة فرعية</option>
                      </select>
                      <select
                        value={ing.id}
                        onChange={(e) => updateIngredient(idx, 'id', e.target.value)}
                        className="select-field text-xs"
                      >
                        <option value="">اختر...</option>
                        {(ing.type === 'item' ? menuItems : subRecipes).map((opt) => (
                          <option key={opt.id} value={opt.id}>{opt.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-20">
                      <input
                        type="number"
                        step="0.1"
                        value={ing.quantity}
                        onChange={(e) => updateIngredient(idx, 'quantity', e.target.value)}
                        className="input-field text-xs"
                        placeholder="الكمية"
                      />
                    </div>
                    <div className="w-16">
                      <input
                        value={ing.unit}
                        onChange={(e) => updateIngredient(idx, 'unit', e.target.value)}
                        className="input-field text-xs"
                        placeholder="الوحدة"
                      />
                    </div>
                    <button onClick={() => removeIngredient(idx)} className="p-1.5 hover:bg-red-100 rounded text-red-500 mt-1">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={handleSave} disabled={saving} className="btn-primary flex-1">
                {saving ? 'جاري...' : editing ? 'تحديث' : 'إضافة'}
              </button>
              <button onClick={() => setShowModal(false)} className="btn-secondary flex-1">إلغاء</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
