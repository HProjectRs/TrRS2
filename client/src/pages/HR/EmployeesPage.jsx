import { useState, useEffect } from 'react';
import {
  Plus, Search, Pencil, Trash2, X, Check, ToggleLeft, ToggleRight,
  Loader2, UserCog
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getEmployees, createEmployee, updateEmployee, deleteEmployee
} from '../../utils/api';

const permissionsList = [
  { key: 'admin', label: 'مدير' },
  { key: 'cashier', label: 'كاشير' },
  { key: 'kitchen', label: 'مطبخ' },
  { key: 'inventory', label: 'مخزون' },
];

const defaultForm = {
  name: '', phone: '', position: '', department: '',
  hire_date: '', base_salary: '', bank_account: '', status: 1,
  permissions: [],
};

export default function EmployeesPage() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const res = await getEmployees();
      if (res.success) setEmployees(res.data);
    } catch (err) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchEmployees(); }, []);

  const filtered = employees.filter((e) =>
    !search || e.name?.includes(search) || e.phone?.includes(search) || e.position?.includes(search)
  );

  const openAdd = () => {
    setEditing(null);
    setForm(defaultForm);
    setShowModal(true);
  };

  const openEdit = (emp) => {
    setEditing(emp);
    setForm({
      name: emp.name || '',
      phone: emp.phone || '',
      position: emp.position || '',
      department: emp.department || '',
      hire_date: emp.hire_date ? emp.hire_date.split('T')[0] : '',
      base_salary: emp.base_salary || '',
      bank_account: emp.bank_account || '',
      status: emp.status ?? 1,
      permissions: emp.permissions || [],
    });
    setShowModal(true);
  };

  const handleTogglePermission = (key) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((p) => p !== key)
        : [...prev.permissions, key],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, base_salary: Number(form.base_salary) || 0 };
      const res = editing
        ? await updateEmployee(editing.id, payload)
        : await createEmployee(payload);
      if (res.success) {
        toast.success(editing ? 'تم تحديث الموظف' : 'تم إضافة الموظف');
        setShowModal(false);
        fetchEmployees();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {} finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      const res = await deleteEmployee(deleteId);
      if (res.success) {
        toast.success('تم حذف الموظف');
        setDeleteId(null);
        fetchEmployees();
      } else {
        toast.error(res.error || 'حدث خطأ');
      }
    } catch (err) {}
  };

  const handleToggleStatus = async (emp) => {
    try {
      const res = await updateEmployee(emp.id, { status: emp.status ? 0 : 1 });
      if (res.success) {
        toast.success('تم تغيير الحالة');
        fetchEmployees();
      }
    } catch (err) {}
  };

  const Modal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowModal(false)}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-bold text-gray-800">{editing ? 'تعديل موظف' : 'إضافة موظف'}</h2>
          <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-500" /></button>
        </div>
        <form onSubmit={handleSave} className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">الاسم</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input w-full" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">رقم الهاتف</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input w-full" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">الوظيفة</label>
              <input required value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="input w-full" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">القسم</label>
              <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="input w-full" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">تاريخ التوظيف</label>
              <input type="date" value={form.hire_date} onChange={(e) => setForm({ ...form, hire_date: e.target.value })} className="input w-full" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">الراتب الأساسي</label>
              <input type="number" value={form.base_salary} onChange={(e) => setForm({ ...form, base_salary: e.target.value })} className="input w-full" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">الحساب البنكي</label>
            <input value={form.bank_account} onChange={(e) => setForm({ ...form, bank_account: e.target.value })} className="input w-full" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">صلاحيات</label>
            <div className="flex flex-wrap gap-3">
              {permissionsList.map((p) => (
                <label key={p.key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.permissions.includes(p.key)}
                    onChange={() => handleTogglePermission(p.key)}
                    className="w-4 h-4 text-emerald-600 rounded border-gray-300"
                  />
                  <span className="text-sm text-gray-700">{p.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="block text-sm font-medium text-gray-700">الحالة</label>
            <button type="button" onClick={() => setForm({ ...form, status: form.status ? 0 : 1 })}>
              {form.status ? <ToggleRight className="w-6 h-6 text-emerald-600" /> : <ToggleLeft className="w-6 h-6 text-gray-400" />}
            </button>
            <span className="text-sm text-gray-600">{form.status ? 'نشط' : 'غير نشط'}</span>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">إلغاء</button>
            <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editing ? 'تحديث' : 'إضافة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <UserCog className="w-6 h-6 text-emerald-600" /> إدارة الموظفين
        </h1>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة موظف
        </button>
      </div>

      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="بحث عن موظف..."
          className="input w-full pr-10"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>الوظيفة</th>
                <th>القسم</th>
                <th>تاريخ التوظيف</th>
                <th>الهاتف</th>
                <th>الحالة</th>
                <th>صلاحيات</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((emp) => (
                <tr key={emp.id}>
                  <td className="font-medium">{emp.name}</td>
                  <td>{emp.position}</td>
                  <td>{emp.department || '—'}</td>
                  <td>{emp.hire_date ? new Date(emp.hire_date).toLocaleDateString('ar-SA') : '—'}</td>
                  <td dir="ltr" className="text-left">{emp.phone || '—'}</td>
                  <td>
                    <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${emp.status ? 'status-paid' : 'status-cancelled'}`}>
                      {emp.status ? 'نشط' : 'غير نشط'}
                    </span>
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {permissionsList.filter((p) => emp.permissions?.includes(p.key)).map((p) => (
                        <span key={p.key} className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{p.label}</span>
                      ))}
                      {(!emp.permissions || emp.permissions.length === 0) && <span className="text-gray-400 text-xs">—</span>}
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <button onClick={() => openEdit(emp)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="تعديل">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleToggleStatus(emp)} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded" title="تغيير الحالة">
                        {emp.status ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                      </button>
                      <button onClick={() => setDeleteId(emp.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded" title="حذف">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="text-center text-gray-400 py-8">لا يوجد موظفون</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && <Modal />}

      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setDeleteId(null)}>
          <div className="bg-white rounded-xl shadow-xl p-6 mx-4 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-800 mb-2">تأكيد الحذف</h3>
            <p className="text-gray-600 mb-4">هل أنت متأكد من حذف هذا الموظف؟</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeleteId(null)} className="btn-secondary">إلغاء</button>
              <button onClick={handleDelete} className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700">حذف</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
