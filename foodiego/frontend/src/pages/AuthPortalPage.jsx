import React, { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { User, Store, Bike, ShieldCheck, KeyRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'

const ROLE_CONFIG = {
  customer: {
    title: 'Customer Portal',
    subtitle: 'Order food from your favorite local restaurants',
    icon: User,
    redirect: '/',
    demo: { email: 'customer1@foodiego.com', password: 'password123' },
    allowRegister: true,
    accent: 'from-brand-500 to-orange-600',
  },
  restaurant_owner: {
    title: 'Restaurant Owner Portal',
    subtitle: 'Manage menus, incoming orders & daily sales',
    icon: Store,
    redirect: '/restaurant/dashboard',
    demo: { email: 'owner1@foodiego.com', password: 'password123' },
    allowRegister: true,
    accent: 'from-indigo-600 to-navy-900',
  },
  delivery_partner: {
    title: 'Delivery Partner Portal',
    subtitle: 'Accept deliveries, navigate & track your earnings',
    icon: Bike,
    redirect: '/delivery/dashboard',
    demo: { email: 'partner1@foodiego.com', password: 'password123' },
    allowRegister: true,
    accent: 'from-emerald-600 to-teal-700',
  },
  admin: {
    title: 'Admin Console',
    subtitle: 'Approve restaurants, manage coupons & view platform metrics',
    icon: ShieldCheck,
    redirect: '/admin/dashboard',
    demo: { email: 'admin@foodiego.com', password: 'admin123' },
    allowRegister: false,
    accent: 'from-navy-900 to-slate-800',
  },
}

export default function AuthPortalPage() {
  const { role = 'customer' } = useParams()
  const config = ROLE_CONFIG[role] || ROLE_CONFIG.customer
  const Icon = config.icon
  const { login, register } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [mode, setMode] = useState('login') // login | register
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    restaurant_name: '',
    cuisine_type: 'Multi-Cuisine',
    address: '',
    city: 'Bengaluru',
    vehicle_type: 'Bike',
    vehicle_number: '',
    license_number: '',
    address_line: '',
    pincode: '560001',
  })

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      if (mode === 'login') {
        await login(form.email, form.password, role)
        toast(`Welcome back to ${config.title}!`)
      } else {
        await register({ ...form, role })
        toast('Account created successfully!')
      }
      navigate(config.redirect)
    } catch (err) {
      toast(err.response?.data?.error || 'Authentication failed', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 bg-slate-50">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden grid md:grid-cols-5">
        {/* Left brand panel */}
        <div className={`md:col-span-2 bg-gradient-to-br ${config.accent} text-white p-8 flex flex-col justify-between`}>
          <div>
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center mb-5">
              <Icon className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold">{config.title}</h1>
            <p className="text-sm text-white/80 mt-2">{config.subtitle}</p>
          </div>

          <div className="space-y-4 mt-8">
            <div className="p-4 rounded-2xl bg-white/10 backdrop-blur border border-white/15 text-xs space-y-1.5">
              <p className="font-bold flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" /> Demo Account
              </p>
              <p className="text-white/90">Email: <span className="font-mono">{config.demo.email}</span></p>
              <p className="text-white/90">Pass: <span className="font-mono">{config.demo.password}</span></p>
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setField('email', config.demo.email)
                  setField('password', config.demo.password)
                }}
                className="mt-2 w-full py-1.5 rounded-lg bg-white text-navy-900 font-bold hover:bg-brand-50 transition"
              >
                Auto-fill Credentials
              </button>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px]">
              {Object.keys(ROLE_CONFIG).map((rKey) => (
                <Link
                  key={rKey}
                  to={`/login/${rKey}`}
                  onClick={() => setMode('login')}
                  className={`px-2.5 py-1 rounded-lg capitalize ${
                    rKey === role ? 'bg-white text-navy-900 font-bold' : 'bg-white/10 hover:bg-white/20'
                  }`}
                >
                  {rKey.replace('_', ' ')}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Right form panel */}
        <div className="md:col-span-3 p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-extrabold text-navy-900">
              {mode === 'login' ? 'Sign in' : 'Create account'}
            </h2>
            {config.allowRegister && (
              <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className={`px-3 py-1.5 rounded-lg ${mode === 'login' ? 'bg-white shadow text-navy-900' : 'text-slate-500'}`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className={`px-3 py-1.5 rounded-lg ${mode === 'register' ? 'bg-white shadow text-navy-900' : 'text-slate-500'}`}
                >
                  Register
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Full Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setField('name', e.target.value)}
                    placeholder="John Doe"
                    className="mt-1 w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Phone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                    placeholder="9876543210"
                    className="mt-1 w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-600">Email Address *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Password *</label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 6 : 1}
                value={form.password}
                onChange={(e) => setField('password', e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-400"
              />
            </div>

            {mode === 'register' && role === 'customer' && (
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-600">Delivery Address</label>
                  <input
                    value={form.address_line}
                    onChange={(e) => setField('address_line', e.target.value)}
                    placeholder="Flat, Street, Area"
                    className="mt-1 w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Pincode</label>
                  <input
                    value={form.pincode}
                    onChange={(e) => setField('pincode', e.target.value)}
                    className="mt-1 w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && role === 'restaurant_owner' && (
              <div className="space-y-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                <p className="text-xs font-bold text-navy-900">Restaurant Details</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={form.restaurant_name}
                    onChange={(e) => setField('restaurant_name', e.target.value)}
                    placeholder="Restaurant Name *"
                    className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white"
                  />
                  <input
                    value={form.cuisine_type}
                    onChange={(e) => setField('cuisine_type', e.target.value)}
                    placeholder="Cuisine (e.g. North Indian)"
                    className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white"
                  />
                </div>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setField('address', e.target.value)}
                  placeholder="Full Restaurant Address *"
                  className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white"
                />
                <p className="text-[11px] text-amber-700 font-medium">
                  Note: New restaurant registrations require Admin approval before appearing publicly.
                </p>
              </div>
            )}

            {mode === 'register' && role === 'delivery_partner' && (
              <div className="space-y-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                <p className="text-xs font-bold text-navy-900">Vehicle Details</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <select
                    value={form.vehicle_type}
                    onChange={(e) => setField('vehicle_type', e.target.value)}
                    className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white"
                  >
                    <option>Bike</option>
                    <option>Scooter</option>
                    <option>EV Scooter</option>
                    <option>Bicycle</option>
                  </select>
                  <input
                    required
                    value={form.vehicle_number}
                    onChange={(e) => setField('vehicle_number', e.target.value)}
                    placeholder="Vehicle No (KA-01-XX-1234)"
                    className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white"
                  />
                </div>
                <input
                  value={form.license_number}
                  onChange={(e) => setField('license_number', e.target.value)}
                  placeholder="Driving License Number"
                  className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white font-bold py-3 rounded-xl shadow-md transition"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
