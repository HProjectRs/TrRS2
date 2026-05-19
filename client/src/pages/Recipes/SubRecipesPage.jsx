import { useState, useEffect } from 'react';
import {
  Plus, Edit3, Trash2, Loader2, X, Search, Link2
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getSubRecipes, getInventory, getRecipes,
  createSubRecipe, updateSubRecipe, deleteSubRecipe
} from '../../utils/api';

const emptySubRecipe = {
  name: '', unit: 'قطعة', cost: 0, notes: '', ingredients: [],
};

export default function SubRecipesPage() {
  const [subRecipes, setSubRecipes] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptySubRecipe);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [subRes, menuRes, recipesRes] = await Promise.all([
        getSubRecipes(),
        getInventory(),
        getRecipes(),
      ]);
      if (subRes.success) setSubRecipes(subRes.data || []);
      if (menuRes.success) setMenuItems(menuRes.data || []);
      if (recipesRes.success) setRecipes(recipesRes.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filtered = search
    ? subRecipes.filter((sr) => sr.name?.toLowerCase().includes(search.toLowerCase()))
    : subRecipes;

  const openAdd = () => {
    setEditing(null);
    setForm({
      ...emptySubRecipe,
      ingredients: [{ inventory_item_id: '', name: '', quantity: 1, unit: 'قطعة' }],
    });
    setShowModal(true);
  };

  const openEdit = (sr) => {
    setEditing(sr);
    setForm({
      name: sr.name || '',
      unit: sr.unit || 'قطعة',
      cost: sr.cost || 0,
      notes: sr.notes || '',
      ingredients: (sr.ingredients || []).map((ing) => ({
        inventory_item_id: ing.inventory_item_id?.toString() || '',
        name: ing.item_name || '',
        quantity: ing.quantity || 1,
        unit: ing.unit || 'قطعة',
      })),
    });
    setShowModal(true);
  };

  const addIngredient = () => {
    setForm((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, { inventory_item_id: '', name: '', quantity: 1, unit: 'قطعة' }],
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
      if (field === 'inventory_item_id' && value) {
        const item = menuItems.find((m) => m.id == value);
        if (item) {
          updated[idx].name = item.name;
          updated[idx].unit = item.unit;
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
        unit: form.unit,
        cost: Number(form.cost),
        notes: form.notes,
        ingredients: form.ingredients.map((ing) => ({
          inventory_item_id: ing.inventory_item_id || null,
          quantity: Number(ing.quantity),
          unit: ing.unit,
        })),
      };
      let res;
      if (editing) res = await updateSubRecipe(editing.id, payload);
      else res = await createSubRecipe(payload);
      if (res.success) {
        toast.success(editing ? 'تم التحديث' : 'تمت الإضافة');
        setShowModal(false);
        fetchData();
      } else toast.error(res.error || 'فشل الحفظ');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('هل أنت متأكد من الحذف؟')) return;
    try {
      const res = await deleteSubRecipe(id);
      if (res.success) { toast.success('تم الحذف'); fetchData(); }
      else toast.error(res.error || 'فشل الحذف');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const findUsedIn = (subId) => {
    return recipes.filter((r) =>
      r.ingredients?.some((ing) => ing.sub_recipe_id == subId)
    );
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">الوصفات الفرعية</h1>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة وصفة فرعية
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder="بحث..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-field pr-10"
        />
      </div>

      <div className="card">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-gray-400 text-center py-12">لا توجد وصفات فرعية</p>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>الوحدة</th>
                  <th>التكلفة</th>
                  <th>مستخدم في</th>
                  <th>ملاحظات</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((sr) => {
                  const usedIn = findUsedIn(sr.id);
                  const isExpanded = expandedId === sr.id;
                  return (
                    <>
                      <tr
                        key={sr.id}
                        className="cursor-pointer"
                        onClick={() => setExpandedId(isExpanded ? null : sr.id)}
                      >
                        <td className="font-medium">{sr.name}</td>
                        <td>{sr.unit}</td>
                        <td>{Number(sr.cost || 0).toFixed(2)} ر.س</td>
                        <td>
                          {usedIn.length > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs">
                              <Link2 className="w-3 h-3" /> {usedIn.length} وصفة
                            </span>
                          ) : (
                            <span className="text-gray-400 text-xs">—</span>
                          )}
                        </td>
                        <td className="text-gray-500 max-w-[150px] truncate">{sr.notes || '—'}</td>
                        <td>
                          <div className="flex gap-1">
                            <button onClick={(e) => { e.stopPropagation(); openEdit(sr); }} className="p-1.5 hover:bg-blue-100 rounded text-blue-600">
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); handleDelete(sr.id); }} className="p-1.5 hover:bg-red-100 rounded text-red-600">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${sr.id}-details`}>
                          <td colSpan={6} className="bg-gray-50 px-6 py-4">
                            <p className="text-sm font-medium text-gray-600 mb-2">المكونات:</p>
                            {sr.ingredients && sr.ingredients.length > 0 ? (
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="border-b border-gray-200">
                                    <th className="text-right py-1 px-2">المكون</th>
                                    <th className="text-right py-1 px-2">الكمية</th>
                                    <th className="text-right py-1 px-2">الوحدة</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {sr.ingredients.map((ing, idx) => (
                                    <tr key={idx}>
                                      <td className="py-1 px-2">{ing.item_name || ing.name || '—'}</td>
                                      <td className="py-1 px-2">{ing.quantity}</td>
                                      <td className="py-1 px-2">{ing.unit}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            ) : (
                              <p className="text-gray-400 text-sm">لا توجد مكونات</p>
                            )}
                            {usedIn.length > 0 && (
                              <div className="mt-3">
                                <p className="text-sm font-medium text-gray-600 mb-1">مستخدمة في الوصفات التالية:</p>
                                <div className="flex gap-2 flex-wrap">
                                  {usedIn.map((r) => (
                                    <span key={r.id} className="px-2 py-1 bg-gray-100 rounded text-xs text-gray-600">
                                      {r.name}
                                    </span>
                                  ))}
                                </div>
                              </div>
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
              <h3 className="text-lg font-bold text-gray-800">{editing ? 'تعديل وصفة فرعية' : 'إضافة وصفة فرعية'}</h3>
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
                  <label className="block text-sm text-gray-600 mb-1">الوحدة</label>
                  <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="input-field" />
                </div>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">التكلفة</label>
                <input type="number" step="0.01" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className="input-field" />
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
                        value={ing.inventory_item_id}
                        onChange={(e) => updateIngredient(idx, 'inventory_item_id', e.target.value)}
                        className="select-field text-xs"
                      >
                        <option value="">اختر مادة خام...</option>
                        {menuItems.map((item) => (
                          <option key={item.id} value={item.id}>{item.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-20">
                      <input
                        type="number" step="0.1" value={ing.quantity}
                        onChange={(e) => updateIngredient(idx, 'quantity', e.target.value)}
                        className="input-field text-xs" placeholder="الكمية"
                      />
                    </div>
                    <div className="w-16">
                      <input
                        value={ing.unit}
                        onChange={(e) => updateIngredient(idx, 'unit', e.target.value)}
                        className="input-field text-xs" placeholder="وحدة"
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
