import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import LoadingSpinner from './components/LoadingSpinner'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const POS = lazy(() => import('./pages/POS'))
const Inventory = lazy(() => import('./pages/Inventory'))
const HR = lazy(() => import('./pages/HR'))
const Accounting = lazy(() => import('./pages/Accounting'))
const Recipes = lazy(() => import('./pages/Recipes'))
const Tables = lazy(() => import('./pages/Tables'))
const Suppliers = lazy(() => import('./pages/Suppliers'))
const CRM = lazy(() => import('./pages/CRM'))
const Delivery = lazy(() => import('./pages/Delivery'))
const Reports = lazy(() => import('./pages/Reports'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const KDS = lazy(() => import('./pages/KDS'))

function LazyPage({ Component }) {
  return (
    <Suspense fallback={<LoadingSpinner size="lg" />}>
      <Component />
    </Suspense>
  )
}

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('token')
  if (!token) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LazyPage Component={LoginPage} />} />
      <Route path="/kds" element={<LazyPage Component={KDS} />} />
      <Route element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }>
        <Route index element={<LazyPage Component={Dashboard} />} />
        <Route path="pos" element={<LazyPage Component={POS} />} />
        <Route path="inventory" element={<LazyPage Component={Inventory} />} />
        <Route path="hr" element={<LazyPage Component={HR} />} />
        <Route path="accounting" element={<LazyPage Component={Accounting} />} />
        <Route path="recipes" element={<LazyPage Component={Recipes} />} />
        <Route path="tables" element={<LazyPage Component={Tables} />} />
        <Route path="suppliers" element={<LazyPage Component={Suppliers} />} />
        <Route path="crm" element={<LazyPage Component={CRM} />} />
        <Route path="delivery" element={<LazyPage Component={Delivery} />} />
        <Route path="reports" element={<LazyPage Component={Reports} />} />
      </Route>
    </Routes>
  )
}
