import React, { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  ShoppingBag,
  Bell,
  LogOut,
  UtensilsCrossed,
  Store,
  Bike,
  ShieldCheck,
  User,
  Menu,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useSocket } from '../context/SocketContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const { cart, setDrawerOpen } = useCart()
  const { notifications, unreadCount, markAllRead } = useSocket()
  const [notifOpen, setNotifOpen] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const dashboardPath =
    user?.role === 'restaurant_owner'
      ? '/restaurant/dashboard'
      : user?.role === 'delivery_partner'
      ? '/delivery/dashboard'
      : user?.role === 'admin'
      ? '/admin/dashboard'
      : '/customer/dashboard'

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to={user ? dashboardPath : '/'} className="flex items-center gap-2.5 group shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 flex items-center justify-center shadow-sm shadow-brand-200 group-hover:scale-105 transition">
            <UtensilsCrossed className="w-5 h-5 text-white" />
          </div>
          <div className="leading-tight">
            <span className="font-extrabold text-xl tracking-tight text-navy-900">
              Foodie<span className="text-brand-500">Go</span>
            </span>
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider -mt-0.5">
              Local Delivery
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-navy-700">
          {!user && (
            <>
              <Link to="/" className={`hover:text-brand-600 transition ${location.pathname === '/' ? 'text-brand-600 font-semibold' : ''}`}>
                Explore
              </Link>
              <Link to="/login/customer" className="hover:text-brand-600 transition flex items-center gap-1.5">
                <User className="w-4 h-4" /> Customer
              </Link>
              <Link to="/login/restaurant_owner" className="hover:text-brand-600 transition flex items-center gap-1.5">
                <Store className="w-4 h-4" /> Restaurant
              </Link>
              <Link to="/login/delivery_partner" className="hover:text-brand-600 transition flex items-center gap-1.5">
                <Bike className="w-4 h-4" /> Delivery
              </Link>
              <Link to="/login/admin" className="hover:text-brand-600 transition flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Admin
              </Link>
            </>
          )}
          {user && user.role === 'customer' && (
            <>
              <Link to="/" className={`hover:text-brand-600 transition ${location.pathname === '/' ? 'text-brand-600 font-semibold' : ''}`}>
                Browse Food
              </Link>
              <Link to="/customer/dashboard" className={`hover:text-brand-600 transition ${location.pathname.startsWith('/customer') ? 'text-brand-600 font-semibold' : ''}`}>
                My Orders & Profile
              </Link>
            </>
          )}
          {user && user.role !== 'customer' && (
            <Link to={dashboardPath} className="text-brand-600 font-semibold capitalize">
              {user.role.replace('_', ' ')} Portal
            </Link>
          )}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {user && user.role === 'customer' && (
            <button
              onClick={() => setDrawerOpen(true)}
              className="relative flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white px-3.5 py-2 rounded-xl text-sm font-semibold shadow-sm transition"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              {cart.item_count > 0 && (
                <span className="bg-white text-brand-600 text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                  {cart.item_count}
                </span>
              )}
            </button>
          )}

          {user && (
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o)
                  if (!notifOpen && unreadCount > 0) markAllRead()
                }}
                className="relative p-2 rounded-xl hover:bg-slate-100 text-navy-700 transition"
                title="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-brand-500 rounded-full ring-2 ring-white" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                    <span className="font-semibold text-sm text-navy-900">Notifications</span>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-navy-700"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-sm text-slate-400 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="p-3.5 hover:bg-slate-50">
                          <p className="text-xs font-semibold text-navy-900">{n.title}</p>
                          <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {user ? (
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="text-right leading-tight">
                <p className="text-xs font-bold text-navy-900 max-w-[130px] truncate">{user.name}</p>
                <p className="text-[10px] text-slate-500 capitalize">{user.role.replace('_', ' ')}</p>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/login/customer"
              className="hidden sm:inline-flex items-center bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold px-4 py-2 rounded-xl shadow-sm transition"
            >
              Sign In
            </Link>
          )}

          <button
            className="md:hidden p-2 rounded-xl hover:bg-slate-100"
            onClick={() => setMobileMenu((m) => !m)}
          >
            {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenu && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 text-sm font-medium">
          {!user ? (
            <>
              <Link to="/" onClick={() => setMobileMenu(false)} className="block py-2">Explore Food</Link>
              <Link to="/login/customer" onClick={() => setMobileMenu(false)} className="block py-2">Customer Login</Link>
              <Link to="/login/restaurant_owner" onClick={() => setMobileMenu(false)} className="block py-2">Restaurant Portal</Link>
              <Link to="/login/delivery_partner" onClick={() => setMobileMenu(false)} className="block py-2">Delivery Portal</Link>
              <Link to="/login/admin" onClick={() => setMobileMenu(false)} className="block py-2">Admin Portal</Link>
            </>
          ) : (
            <>
              <Link to={dashboardPath} onClick={() => setMobileMenu(false)} className="block py-2 text-brand-600 font-semibold">
                Dashboard ({user.name})
              </Link>
              {user.role === 'customer' && (
                <Link to="/" onClick={() => setMobileMenu(false)} className="block py-2">Browse Food</Link>
              )}
              <button onClick={() => { setMobileMenu(false); handleLogout() }} className="block py-2 text-rose-600">
                Logout
              </button>
            </>
          )}
        </div>
      )}
    </header>
  )
}
