import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { SocketProvider } from './context/SocketContext'
import { CartProvider } from './context/CartContext'
import { ToastProvider } from './components/Toast'
import Navbar from './components/Navbar'
import CartDrawer from './components/CartDrawer'

import HomePage from './pages/HomePage'
import RestaurantDetailPage from './pages/RestaurantDetailPage'
import AuthPortalPage from './pages/AuthPortalPage'

import CustomerDashboard from './dashboards/CustomerDashboard'
import RestaurantDashboard from './dashboards/RestaurantDashboard'
import DeliveryDashboard from './dashboards/DeliveryDashboard'
import AdminDashboard from './dashboards/AdminDashboard'

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth()
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading FoodieGo...</div>
  }
  if (!user) {
    return <Navigate to={`/login/${allowedRoles[0]}`} replace />
  }
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />
  }
  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <CartProvider>
              <div className="min-h-screen flex flex-col bg-slate-50">
                <Navbar />
                <CartDrawer />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/restaurant/:id" element={<RestaurantDetailPage />} />
                    <Route path="/login/:role" element={<AuthPortalPage />} />
                    <Route path="/login" element={<Navigate to="/login/customer" replace />} />

                    <Route
                      path="/customer/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['customer']}>
                          <CustomerDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/restaurant/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['restaurant_owner']}>
                          <RestaurantDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/delivery/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['delivery_partner']}>
                          <DeliveryDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['admin']}>
                          <AdminDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </main>
                <footer className="bg-navy-900 text-slate-400 text-xs py-6 mt-12">
                  <div className="max-w-7xl mx-auto px-4 flex flex-wrap justify-between items-center gap-2">
                    <p>
                      <strong className="text-white">FoodieGo</strong> — Local SQLite Food Delivery & Management System
                    </p>
                    <p>Flask • SQLAlchemy • SQLite (`foodiego.db`) • React • Tailwind • Socket.IO</p>
                  </div>
                </footer>
              </div>
            </CartProvider>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
