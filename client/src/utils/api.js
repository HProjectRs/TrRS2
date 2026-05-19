import axios from 'axios'
import toast from 'react-hot-toast'

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
      return Promise.reject(error)
    }
    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'حدث خطأ غير متوقع'
    toast.error(message)
    return Promise.reject(error)
  }
)

function handleResponse(promise) {
  return promise.then((res) => res.data).catch((err) => {
    console.error(err)
    throw err
  })
}

export default api

// ===================== POS =====================
export const getOrders = (filters = {}) => handleResponse(api.get('/orders', { params: filters }))
export const getOrdersByStatus = (statuses) => handleResponse(api.get('/orders', { params: { status: statuses.join(',') } }))
export const getOrder = (id) => handleResponse(api.get(`/orders/${id}`))
export const createOrder = (data) => handleResponse(api.post('/orders', data))
export const updateOrder = (id, data) => handleResponse(api.put(`/orders/${id}`, data))
export const payOrder = (id, data) => handleResponse(api.post(`/orders/${id}/pay`, data))
export const cancelOrder = (id, reason) => handleResponse(api.post(`/orders/${id}/cancel`, { reason }))
export const getMenu = () => handleResponse(api.get('/menu'))

// ===================== Inventory =====================
export const getInventory = (category) => {
  const params = category ? { category } : {}
  return handleResponse(api.get('/inventory', { params }))
}
export const getInventoryItem = (id) => handleResponse(api.get(`/inventory/${id}`))
export const createItem = (data) => handleResponse(api.post('/inventory', data))
export const updateItem = (id, data) => handleResponse(api.put(`/inventory/${id}`, data))
export const deleteItem = (id) => handleResponse(api.delete(`/inventory/${id}`))

export const getTransactions = (filters) => handleResponse(api.get('/inventory/transactions', { params: filters }))
export const createTransaction = (data) => handleResponse(api.post('/inventory/transactions', data))

export const getLowStockAlerts = () => handleResponse(api.get('/inventory/alerts/low-stock'))
export const getExpiringAlerts = (days) => handleResponse(api.get('/inventory/alerts/expiring', { params: { days } }))

export const getWaste = () => handleResponse(api.get('/inventory/waste'))
export const recordWaste = (data) => handleResponse(api.post('/inventory/waste', data))

export const getStockCounts = () => handleResponse(api.get('/inventory/stock-counts'))
export const recordStockCount = (data) => handleResponse(api.post('/inventory/stock-counts', data))

export const getCOGS = (startDate, endDate) => handleResponse(api.get('/inventory/cogs', { params: { startDate, endDate } }))
export const getStockValue = () => handleResponse(api.get('/inventory/stock-value'))

// ===================== HR =====================
export const getEmployees = () => handleResponse(api.get('/hr/employees'))
export const createEmployee = (data) => handleResponse(api.post('/hr/employees', data))
export const updateEmployee = (id, data) => handleResponse(api.put(`/hr/employees/${id}`, data))
export const deleteEmployee = (id) => handleResponse(api.delete(`/hr/employees/${id}`))

export const getAttendance = (filters) => handleResponse(api.get('/hr/attendance', { params: filters }))
export const clockInOut = (data) => handleResponse(api.post('/hr/attendance', data))
export const getAttendanceSummary = (employeeId, month, year) =>
  handleResponse(api.get(`/hr/attendance/summary/${employeeId}`, { params: { month, year } }))

export const getLeaveRequests = () => handleResponse(api.get('/hr/leaves'))
export const createLeaveRequest = (data) => handleResponse(api.post('/hr/leaves', data))
export const approveLeave = (id) => handleResponse(api.put(`/hr/leaves/${id}/approve`))
export const rejectLeave = (id) => handleResponse(api.put(`/hr/leaves/${id}/reject`))

export const getPayroll = (month, year) => handleResponse(api.get('/hr/payroll', { params: { month, year } }))
export const calculatePayroll = (month, year) => handleResponse(api.post('/hr/payroll/calculate', { month, year }))
export const paySalary = (id) => handleResponse(api.post(`/hr/payroll/${id}/pay`))
export const getPayrollSummary = (month, year) => handleResponse(api.get('/hr/payroll/summary', { params: { month, year } }))

// ===================== Accounting =====================
export const getChartOfAccounts = () => handleResponse(api.get('/accounting/accounts'))
export const addAccount = (data) => handleResponse(api.post('/accounting/accounts', data))

export const getJournal = () => handleResponse(api.get('/accounting/journal'))
export const createJournalEntry = (data) => handleResponse(api.post('/accounting/journal', data))
export const getJournalEntry = (id) => handleResponse(api.get(`/accounting/journal/${id}`))

export const getLedger = (accountId) => handleResponse(api.get(`/accounting/ledger/${accountId}`))

export const getTrialBalance = () => handleResponse(api.get('/accounting/trial-balance'))

export const getProfitLoss = (startDate, endDate) =>
  handleResponse(api.get('/accounting/profit-loss', { params: { startDate, endDate } }))

export const getCashRegisters = () => handleResponse(api.get('/accounting/cash-registers'))
export const openRegister = (data) => handleResponse(api.post('/accounting/cash-registers/open', data))
export const closeRegister = (id, data) => handleResponse(api.post(`/accounting/cash-registers/${id}/close`, data))

export const getTaxRecords = () => handleResponse(api.get('/accounting/tax'))
export const createTaxRecord = (data) => handleResponse(api.post('/accounting/tax', data))

// ===================== Recipes =====================
export const getRecipes = () => handleResponse(api.get('/recipes'))
export const createRecipe = (data) => handleResponse(api.post('/recipes', data))
export const getRecipe = (id) => handleResponse(api.get(`/recipes/${id}`))
export const updateRecipe = (id, data) => handleResponse(api.put(`/recipes/${id}`, data))
export const deleteRecipe = (id) => handleResponse(api.delete(`/recipes/${id}`))

export const addIngredient = (recipeId, data) => handleResponse(api.post(`/recipes/${recipeId}/ingredients`, data))
export const updateIngredient = (id, data) => handleResponse(api.put(`/recipes/ingredients/${id}`, data))
export const removeIngredient = (id) => handleResponse(api.delete(`/recipes/ingredients/${id}`))

export const calculateCost = (recipeId) => handleResponse(api.get(`/recipes/${recipeId}/cost`))
export const getFoodCost = (recipeId) => handleResponse(api.get(`/recipes/${recipeId}/food-cost`))
export const recalculateRecipeCost = (recipeId) => handleResponse(api.post(`/recipes/${recipeId}/calculate-cost`))
export const recalculateAllRecipeCosts = () => handleResponse(api.post('/recipes/recalculate-all'))
export const updateItemPrice = (id, unit_cost) => handleResponse(api.put(`/inventory/items/${id}/price`, { unit_cost }))

export const getSubRecipes = () => handleResponse(api.get('/recipes/sub-recipes'))
export const createSubRecipe = (data) => handleResponse(api.post('/recipes/sub-recipes', data))
export const addSubRecipeIngredient = (id, data) => handleResponse(api.post(`/recipes/sub-recipes/${id}/ingredients`, data))

// ===================== Tables =====================
export const getTables = () => handleResponse(api.get('/tables'))
export const createTable = (data) => handleResponse(api.post('/tables', data))
export const updateTable = (id, data) => handleResponse(api.put(`/tables/${id}`, data))
export const deleteTable = (id) => handleResponse(api.delete(`/tables/${id}`))
export const updateTableStatus = (id, status) => handleResponse(api.put(`/tables/${id}/status`, { status }))

export const getReservations = (date) => handleResponse(api.get('/tables/reservations', { params: { date } }))
export const createReservation = (data) => handleResponse(api.post('/tables/reservations', data))
export const updateReservation = (id, data) => handleResponse(api.put(`/tables/reservations/${id}`, data))

export const getWaitlist = () => handleResponse(api.get('/tables/waitlist'))
export const addToWaitlist = (data) => handleResponse(api.post('/tables/waitlist', data))
export const notifyWaitlist = (id) => handleResponse(api.post(`/tables/waitlist/${id}/notify`))

export const getTableHistory = (id) => handleResponse(api.get(`/tables/${id}/history`))

// ===================== Suppliers =====================
export const getSuppliers = () => handleResponse(api.get('/suppliers'))
export const createSupplier = (data) => handleResponse(api.post('/suppliers', data))
export const getSupplier = (id) => handleResponse(api.get(`/suppliers/${id}`))
export const updateSupplier = (id, data) => handleResponse(api.put(`/suppliers/${id}`, data))
export const rateSupplier = (id, data) => handleResponse(api.post(`/suppliers/${id}/rate`, data))

export const getPurchaseOrders = (supplierId) => {
  const params = supplierId ? { supplierId } : {}
  return handleResponse(api.get('/suppliers/purchase-orders', { params }))
}
export const createPurchaseOrder = (data) => handleResponse(api.post('/suppliers/purchase-orders', data))
export const getPurchaseOrder = (id) => handleResponse(api.get(`/suppliers/purchase-orders/${id}`))
export const updatePurchaseOrderStatus = (id, status) =>
  handleResponse(api.put(`/suppliers/purchase-orders/${id}/status`, { status }))
export const receivePurchaseOrder = (id, data) =>
  handleResponse(api.post(`/suppliers/purchase-orders/${id}/receive`, data))

export const compareSupplierPrices = () => handleResponse(api.get('/suppliers/compare-prices'))

// ===================== CRM =====================
export const getCustomers = (search) => {
  const params = search ? { search } : {}
  return handleResponse(api.get('/crm/customers', { params }))
}
export const createCustomer = (data) => handleResponse(api.post('/crm/customers', data))
export const getCustomer = (id) => handleResponse(api.get(`/crm/customers/${id}`))
export const updateCustomer = (id, data) => handleResponse(api.put(`/crm/customers/${id}`, data))

export const getCustomerOrders = (id) => handleResponse(api.get(`/crm/customers/${id}/orders`))
export const getCustomerLoyalty = (id) => handleResponse(api.get(`/crm/customers/${id}/loyalty`))
export const redeemPoints = (customerId, data) =>
  handleResponse(api.post(`/crm/customers/${customerId}/redeem`, data))

export const getLoyaltyTiers = () => handleResponse(api.get('/crm/loyalty-tiers'))
export const createLoyaltyTier = (data) => handleResponse(api.post('/crm/loyalty-tiers', data))

export const getCampaigns = () => handleResponse(api.get('/crm/campaigns'))
export const createCampaign = (data) => handleResponse(api.post('/crm/campaigns', data))
export const sendCampaign = (id) => handleResponse(api.post(`/crm/campaigns/${id}/send`))

// ===================== Delivery =====================
export const getDeliveryZones = () => handleResponse(api.get('/delivery/zones'))
export const createDeliveryZone = (data) => handleResponse(api.post('/delivery/zones', data))

export const getDrivers = () => handleResponse(api.get('/delivery/drivers'))
export const createDriver = (data) => handleResponse(api.post('/delivery/drivers', data))
export const updateDriverStatus = (id, status) => handleResponse(api.put(`/delivery/drivers/${id}/status`, { status }))

export const getDeliveryOrders = () => handleResponse(api.get('/delivery/orders'))
export const createDeliveryOrder = (data) => handleResponse(api.post('/delivery/orders', data))

export const assignDriver = (id, driverId) => handleResponse(api.post(`/delivery/orders/${id}/assign`, { driverId }))
export const updateDeliveryStatus = (id, status) => handleResponse(api.put(`/delivery/orders/${id}/status`, { status }))

export const getDeliveryTracking = (id) => handleResponse(api.get(`/delivery/orders/${id}/tracking`))

// ===================== Reports =====================
export const getDashboard = () => handleResponse(api.get('/reports/dashboard'))

export const getSalesDaily = (startDate, endDate) =>
  handleResponse(api.get('/reports/sales/daily', { params: { startDate, endDate } }))
export const getSalesMonthly = (year) =>
  handleResponse(api.get('/reports/sales/monthly', { params: { year } }))

export const getSalesByItem = () => handleResponse(api.get('/reports/sales/by-item'))
export const getSalesByChannel = () => handleResponse(api.get('/reports/sales/by-channel'))
export const getSalesPeakHours = (date) => handleResponse(api.get('/reports/sales/peak-hours', { params: { date } }))

export const getCOGSReport = (startDate, endDate) =>
  handleResponse(api.get('/reports/cogs', { params: { startDate, endDate } }))

export const getWasteReport = () => handleResponse(api.get('/reports/waste'))
export const getVarianceReport = (startDate, endDate) =>
  handleResponse(api.get('/reports/variance', { params: { start_date: startDate, end_date: endDate } }))
export const getMenuMix = () => handleResponse(api.get('/reports/menu-mix'))

export const getPrimeCost = () => handleResponse(api.get('/reports/prime-cost'))

export const getEmployeePerformance = () => handleResponse(api.get('/reports/employee-performance'))

export const exportReport = (type, format, startDate, endDate, month, year) =>
  handleResponse(api.get('/reports/export', { params: { type, format, start_date: startDate, end_date: endDate, month, year }, responseType: 'blob' }))
