import { useState, useEffect } from 'react';
import {
  Plus, X, Users, Circle, Square, Loader2,
  Clock, CreditCard, Wrench
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getTables, createTable, updateTable, deleteTable } from '../../utils/api';

const STATUS_COLORS = {
  free: { bg: 'bg-green-100 border-green-400', text: 'text-green-700', label: 'فارغة' },
  occupied: { bg: 'bg-red-100 border-red-400', text: 'text-red-700', label: 'مشغولة' },
  reserved: { bg: 'bg-orange-100 border-orange-400', text: 'text-orange-700', label: 'محجوزة' },
  maintenance: { bg: 'bg-gray-100 border-gray-400', text: 'text-gray-600', label: 'صيانة' },
};

const STATUS_ACTIONS = [
  { value: 'free', label: 'فارغة', color: 'bg-green-100 text-green-700' },
  { value: 'occupied', label: 'مشغولة', color: 'bg-red-100 text-red-700' },
  { value: 'reserved', label: 'محجوزة', color: 'bg-orange-100 text-orange-700' },
  { value: 'maintenance', label: 'صيانة', color: 'bg-gray-100 text-gray-600' },
];

export default function TablesPage() {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState(null);
  const [showSidePanel, setShowSidePanel] = useState(false);
  const [addMode, setAddMode] = useState(false);
  const [newTableNumber, setNewTableNumber] = useState('');
  const [newTableCapacity, setNewTableCapacity] = useState(4);

  const fetchTables = async () => {
    setLoading(true);
    try {
      const res = await getTables();
      if (res.success) setTables(res.data || []);
      else toast.error(res.error || 'فشل تحميل الطاولات');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTables();
  }, []);

  const handleAddTable = async () => {
    if (!newTableNumber) { toast.error('الرجاء إدخال رقم الطاولة'); return; }
    try {
      const res = await createTable({ table_number: newTableNumber, capacity: newTableCapacity });
      if (res.success) {
        toast.success('تمت إضافة الطاولة');
        setAddMode(false);
        setNewTableNumber('');
        fetchTables();
      } else toast.error(res.error || 'فشل الإضافة');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleStatusChange = async (table, newStatus) => {
    try {
      const res = await updateTable(table.id, { status: newStatus });
      if (res.success) {
        toast.success('تم تغيير الحالة');
        fetchTables();
        if (selectedTable?.id === table.id) {
          setSelectedTable({ ...table, status: newStatus });
        }
      } else toast.error(res.error || 'فشل تغيير الحالة');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteTable = async (id) => {
    if (!confirm('هل أنت متأكد من حذف هذه الطاولة؟')) return;
    try {
      const res = await deleteTable(id);
      if (res.success) { toast.success('تم الحذف'); fetchTables(); setShowSidePanel(false); }
      else toast.error(res.error || 'فشل الحذف');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openTablePanel = (table) => {
    setSelectedTable(table);
    setShowSidePanel(true);
  };

  return (
    <div className="p-6 h-[calc(100vh-5rem)] flex gap-6">
      {/* Main Floor Plan */}
      <div className={`flex-1 ${showSidePanel ? 'w-3/4' : 'w-full'} space-y-6`}>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-800">قاعة الطاولات</h1>
          <button
            onClick={() => setAddMode(!addMode)}
            className={`flex items-center gap-2 ${addMode ? 'btn-danger' : 'btn-primary'}`}
          >
            {addMode ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {addMode ? 'إلغاء' : 'إضافة طاولة'}
          </button>
        </div>

        {addMode && (
          <div className="flex gap-3 items-center p-4 bg-amber-50 rounded-lg border border-amber-200">
            <span className="text-sm font-medium text-amber-800">انقر على أي مكان في القاعة لإضافة طاولة</span>
            <input
              type="text"
              placeholder="رقم الطاولة"
              value={newTableNumber}
              onChange={(e) => setNewTableNumber(e.target.value)}
              className="input-field w-32"
            />
            <select
              value={newTableCapacity}
              onChange={(e) => setNewTableCapacity(parseInt(e.target.value))}
              className="select-field w-24"
            >
              {[2, 4, 6, 8, 10].map((n) => (
                <option key={n} value={n}>{n} أشخاص</option>
              ))}
            </select>
            <button onClick={handleAddTable} className="btn-primary text-sm">إضافة</button>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          </div>
        ) : tables.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <Square className="w-16 h-16 mb-4" />
            <p>لا توجد طاولات. أضف طاولات جديدة.</p>
          </div>
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-4">
            {tables.map((table) => {
              const status = STATUS_COLORS[table.status] || STATUS_COLORS.free;
              return (
                <button
                  key={table.id}
                  onClick={() => openTablePanel(table)}
                  className={`relative aspect-square rounded-xl border-2 ${status.bg} ${status.text}
                    flex flex-col items-center justify-center transition-all hover:shadow-lg hover:scale-105
                    ${addMode ? 'cursor-default' : ''}`}
                >
                  <span className="text-lg font-bold">{table.table_number}</span>
                  <span className="text-xs flex items-center gap-1 mt-1">
                    <Users className="w-3 h-3" /> {table.capacity}
                  </span>
                  <span className="text-[10px] mt-1 opacity-75">{status.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Legend */}
        <div className="flex gap-6 text-sm text-gray-600 border-t border-gray-200 pt-4">
          {Object.entries(STATUS_COLORS).map(([key, val]) => (
            <div key={key} className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${val.bg.split(' ')[0]} border`} />
              <span>{val.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Side Panel */}
      {showSidePanel && selectedTable && (
        <div className="w-80 card space-y-4 h-fit sticky top-6 slide-in">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-gray-800">طاولة {selectedTable.table_number}</h3>
            <button onClick={() => setShowSidePanel(false)} className="p-1 hover:bg-gray-100 rounded">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-gray-500" />
            <span className="text-gray-600">السعة: {selectedTable.capacity} أشخاص</span>
          </div>

          <div className={`px-3 py-2 rounded-lg text-sm font-medium ${
            STATUS_COLORS[selectedTable.status]?.bg || 'bg-gray-100'
          } ${STATUS_COLORS[selectedTable.status]?.text || 'text-gray-600'}`}>
            {STATUS_COLORS[selectedTable.status]?.label || selectedTable.status}
          </div>

          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">تغيير الحالة:</p>
            <div className="flex gap-2 flex-wrap">
              {STATUS_ACTIONS.map((action) => (
                <button
                  key={action.value}
                  onClick={() => handleStatusChange(selectedTable, action.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    selectedTable.status === action.value
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      : `${action.color} border-transparent hover:opacity-80`
                  }`}
                >
                  {action.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <button
              onClick={() => { toast.success(`فتح طلب لطاولة ${selectedTable.table_number}`); }}
              className="btn-primary w-full flex items-center justify-center gap-2 text-sm"
            >
              <CreditCard className="w-4 h-4" /> فتح طلب
            </button>
            <button
              onClick={() => { toast.success(`حجز طاولة ${selectedTable.table_number}`); }}
              className="btn-secondary w-full flex items-center justify-center gap-2 text-sm"
            >
              <Clock className="w-4 h-4" /> حجز
            </button>
            <button
              onClick={() => handleDeleteTable(selectedTable.id)}
              className="btn-danger w-full flex items-center justify-center gap-2 text-sm"
            >
              <X className="w-4 h-4" /> حذف الطاولة
            </button>
          </div>

          {selectedTable.current_order && (
            <div className="border-t border-gray-200 pt-3">
              <p className="text-sm font-medium text-gray-700 mb-1">الطلب الحالي:</p>
              <p className="text-sm text-gray-500">#{selectedTable.current_order.id}</p>
              <p className="text-sm font-bold text-emerald-600">
                {Number(selectedTable.current_order.total).toFixed(2)} ر.س
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
