import React, { useState, useEffect, useCallback } from 'react'
import {
  ShieldCheck,
  Users,
  Store,
  Bike,
  ShoppingBag,
  Tag,
  Layers,
  MessageSquareWarning,
  Plus,
  Trash2,
} from 'lucide-react'
import api, { formatCurrency, STATUS_LABELS, STATUS_COLORS } from '../services/api'
import { useSocket } from '../context/SocketContext'
import { useToast } from '../components/Toast'

export default function AdminDashboard() {
  const { socket } = useSocket()
  const { toast } = useToast()

  const [tab, setTab] = useState('restaurants') // restaurants | users | partners | orders | categories | coupons | reviews
  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState([])
  const [restaurants, setRestaurants] = useState([])
  const [partners, setPartners] = useState([])
  const [orders, setOrders] = useState([])
  const [categories, setCategories] = useState([])
  const [coupons, setCoupons] = useState([])
  const [reviews, setReviews] = useState([])

  const [catForm, setCatForm] = useState({ name: '', description: '' })
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discount_type: 'percentage',
    discount_value: 20,
    min_order_amount: 199,
    max_discount_amount: 100,
  })

  const loadAll = useCallback(async () => {
    try {
      const [sRes, uRes, rRes, pRes, oRes, cRes, cpRes, revRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users'),
        api.get('/admin/restaurants'),
        api.get('/admin/delivery-partners'),
        api.get('/admin/orders'),
        api.get('/admin/categories'),
        api.get('/admin/coupons'),
        api.get('/admin/reviews'),
      ])
      setStats(sRes.data.stats)
      setUsers(uRes.data.users || [])
      setRestaurants(rRes.data.restaurants || [])
      setPartners(pRes.data.partners || [])
      setOrders(oRes.data.orders || [])
      setCategories(cRes.data.categories || [])
      setCoupons(cpRes.data.coupons || [])
      setReviews(revRes.data.reviews || [])
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to load admin console', 'error')
    }
  }, [toast])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  useEffect(() => {
    if (!socket) return
    const refresh = () => loadAll()
    socket.on('new_order', refresh)
    socket.on('order_updated', refresh)
    return () => {
      socket.off('new_order', refresh)
      socket.off('order_updated', refresh)
    }
  }, [socket, loadAll])

  const handleApproveRest = async (id, is_approved) => {
    await api.patch(`/admin/restaurants/${id}/approve`, { is_approved })
    toast(is_approved ? 'Restaurant approved!' : 'Restaurant suspended')
    loadAll()
  }

  const handleToggleUser = async (id) => {
    try {
      await api.patch(`/admin/users/${id}/toggle`)
      toast('User status updated')
      loadAll()
    } catch (err) {
      toast(err.response?.data?.error || 'Action failed', 'error')
    }
  }

  const handleCreateCategory = async (e) => {
    e.preventDefault()
    try {
      await api.post('/admin/categories', catForm)
      toast('Category created!')
      setCatForm({ name: '', description: '' })
      loadAll()
    } catch (err) {
      toast(err.response?.data?.error || 'Could not create category', 'error')
    }
  }

  const handleCreateCoupon = async (e) => {
    e.preventDefault()
    try {
      await api.post('/admin/coupons', couponForm)
      toast('Coupon created!')
      setCouponForm({ code: '', description: '', discount_type: 'percentage', discount_value: 20, min_order_amount: 199, max_discount_amount: 100 })
      loadAll()
    } catch (err) {
      toast(err.response?.data?.error || 'Could not create coupon', 'error')
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-navy-900 text-white flex items-center justify-center">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Admin Console</h1>
          <p className="text-sm text-slate-500">Local SQLite Platform Overview & Controls</p>
        </div>
      </div>

      {/* Stats Grid */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Total Sales</p>
            <p className="text-lg font-extrabold text-brand-600 mt-1">{formatCurrency(stats.total_sales)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Total Orders</p>
            <p className="text-lg font-extrabold text-navy-900 mt-1">{stats.total_orders}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Users</p>
            <p className="text-lg font-extrabold text-navy-900 mt-1">{stats.total_users}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Restaurants</p>
            <p className="text-lg font-extrabold text-navy-900 mt-1">
              {stats.restaurants} <span className="text-xs text-amber-600">({stats.pending_restaurants} pending)</span>
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Partners</p>
            <p className="text-lg font-extrabold text-emerald-600 mt-1">{stats.online_partners}/{stats.delivery_partners}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Complaints</p>
            <p className="text-lg font-extrabold text-rose-600 mt-1">{stats.complaints}</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 overflow-x-auto no-scrollbar">
        {[
          { key: 'restaurants', label: 'Restaurants', icon: Store },
          { key: 'orders', label: 'Orders', icon: ShoppingBag },
          { key: 'users', label: 'Users', icon: Users },
          { key: 'partners', label: 'Delivery Partners', icon: Bike },
          { key: 'categories', label: 'Categories', icon: Layers },
          { key: 'coupons', label: 'Coupons', icon: Tag },
          { key: 'reviews', label: 'Reviews & Complaints', icon: MessageSquareWarning },
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-3.5 py-3 text-xs font-bold border-b-2 whitespace-nowrap ${
                tab === t.key ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          )
        })}
      </div>

      {/* Restaurants */}
      {tab === 'restaurants' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="p-4">Restaurant</th>
                <th className="p-4">Owner</th>
                <th className="p-4">Cuisine</th>
                <th className="p-4">Items</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {restaurants.map((r) => (
                <tr key={r.id}>
                  <td className="p-4 font-bold text-navy-900">{r.name}</td>
                  <td className="p-4 text-xs text-slate-600">{r.owner_name}<br />{r.owner_email}</td>
                  <td className="p-4 text-xs text-slate-600">{r.cuisine_type}</td>
                  <td className="p-4 text-xs font-bold">{r.item_count}</td>
                  <td className="p-4">
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${r.is_approved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                      {r.is_approved ? 'Approved' : 'Pending'}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => handleApproveRest(r.id, !r.is_approved)}
                      className={`text-xs font-bold px-3 py-1.5 rounded-lg ${
                        r.is_approved ? 'bg-rose-50 text-rose-700' : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {r.is_approved ? 'Suspend' : 'Approve'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Orders */}
      {tab === 'orders' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="p-4">Order #</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Restaurant</th>
                <th className="p-4">Partner</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="p-4 font-bold text-navy-900">{o.order_number}</td>
                  <td className="p-4 text-xs">{o.customer_name}</td>
                  <td className="p-4 text-xs">{o.restaurant_name}</td>
                  <td className="p-4 text-xs">{o.delivery_partner?.name || '-'}</td>
                  <td className="p-4">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${STATUS_COLORS[o.status]}`}>
                      {STATUS_LABELS[o.status]}
                    </span>
                  </td>
                  <td className="p-4 text-right font-bold">{formatCurrency(o.total_amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Users */}
      {tab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Role</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-4 font-bold text-navy-900">{u.name}</td>
                  <td className="p-4 text-xs text-slate-600">{u.email}</td>
                  <td className="p-4 text-xs capitalize font-semibold">{u.role.replace('_', ' ')}</td>
                  <td className="p-4">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                      {u.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    {u.role !== 'admin' && (
                      <button
                        onClick={() => handleToggleUser(u.id)}
                        className="text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100"
                      >
                        {u.is_active ? 'Disable' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Partners */}
      {tab === 'partners' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="p-4">Partner</th>
                <th className="p-4">Vehicle</th>
                <th className="p-4">Online</th>
                <th className="p-4">Deliveries</th>
                <th className="p-4 text-right">Earnings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {partners.map((p) => (
                <tr key={p.id}>
                  <td className="p-4 font-bold">{p.name}<br /><span className="text-xs font-normal text-slate-500">{p.phone}</span></td>
                  <td className="p-4 text-xs">{p.vehicle_type} • {p.vehicle_number}</td>
                  <td className="p-4">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${p.is_online ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {p.is_online ? 'Online' : 'Offline'}
                    </span>
                  </td>
                  <td className="p-4 font-bold">{p.total_deliveries}</td>
                  <td className="p-4 text-right font-bold text-emerald-600">{formatCurrency(p.total_earnings)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Categories */}
      {tab === 'categories' && (
        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 grid sm:grid-cols-2 gap-3 h-fit">
            {categories.map((c) => (
              <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex justify-between items-center">
                <div>
                  <p className="font-bold text-navy-900">{c.name}</p>
                  <p className="text-xs text-slate-500">{c.item_count} food items</p>
                </div>
                <button
                  onClick={async () => {
                    await api.delete(`/admin/categories/${c.id}`)
                    toast('Category deleted')
                    loadAll()
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleCreateCategory} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <h3 className="font-bold text-navy-900 flex items-center gap-1"><Plus className="w-4 h-4 text-brand-500" /> Add Category</h3>
            <input
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              placeholder="Category Name"
              className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2"
            />
            <input
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              placeholder="Description"
              className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2"
            />
            <button type="submit" className="w-full bg-brand-500 text-white font-bold py-2.5 rounded-xl text-sm">
              Create Category
            </button>
          </form>
        </div>
      )}

      {/* Coupons */}
      {tab === 'coupons' && (
        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-3">
            {coupons.map((c) => (
              <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <span className="font-extrabold text-brand-600 font-mono">{c.code}</span>
                  <p className="text-xs text-slate-600">{c.description}</p>
                  <p className="text-[11px] text-slate-400">
                    {c.discount_type === 'percentage' ? `${c.discount_value}% off` : `₹${c.discount_value} flat`} • Min ₹{c.min_order_amount} • Used {c.used_count}x
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      await api.patch(`/admin/coupons/${c.id}/toggle`)
                      loadAll()
                    }}
                    className={`text-xs font-bold px-3 py-1 rounded-lg ${c.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                  >
                    {c.is_active ? 'Active' : 'Inactive'}
                  </button>
                  <button
                    onClick={async () => {
                      await api.delete(`/admin/coupons/${c.id}`)
                      toast('Coupon deleted')
                      loadAll()
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={handleCreateCoupon} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <h3 className="font-bold text-navy-900 flex items-center gap-1"><Plus className="w-4 h-4 text-brand-500" /> Add Coupon</h3>
            <input
              required
              value={couponForm.code}
              onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
              placeholder="CODE (e.g. SAVE30)"
              className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2 uppercase"
            />
            <input
              value={couponForm.description}
              onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
              placeholder="Description"
              className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={couponForm.discount_type}
                onChange={(e) => setCouponForm({ ...couponForm, discount_type: e.target.value })}
                className="text-sm border border-slate-200 rounded-xl px-3 py-2"
              >
                <option value="percentage">Percentage</option>
                <option value="flat">Flat ₹</option>
              </select>
              <input
                type="number"
                value={couponForm.discount_value}
                onChange={(e) => setCouponForm({ ...couponForm, discount_value: e.target.value })}
                placeholder="Value"
                className="text-sm border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={couponForm.min_order_amount}
                onChange={(e) => setCouponForm({ ...couponForm, min_order_amount: e.target.value })}
                placeholder="Min Order"
                className="text-sm border border-slate-200 rounded-xl px-3 py-2"
              />
              <input
                type="number"
                value={couponForm.max_discount_amount}
                onChange={(e) => setCouponForm({ ...couponForm, max_discount_amount: e.target.value })}
                placeholder="Max Disc"
                className="text-sm border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <button type="submit" className="w-full bg-brand-500 text-white font-bold py-2.5 rounded-xl text-sm">
              Create Coupon
            </button>
          </form>
        </div>
      )}

      {/* Reviews & Complaints */}
      {tab === 'reviews' && (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className={`bg-white rounded-2xl border p-4 ${rev.complaint_flag ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200'}`}
            >
              <div className="flex flex-wrap justify-between items-center gap-2">
                <p className="font-bold text-sm text-navy-900">
                  {rev.customer_name} → <span className="text-brand-600">{rev.restaurant_name}</span>
                </p>
                <div className="flex gap-2">
                  {rev.complaint_flag && (
                    <span className="text-[11px] font-bold bg-rose-600 text-white px-2.5 py-0.5 rounded-full">
                      COMPLAINT
                    </span>
                  )}
                  <span className="text-xs font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                    Rest: {rev.restaurant_rating}/5
                  </span>
                  {rev.delivery_rating && (
                    <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                      Delivery: {rev.delivery_rating}/5
                    </span>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-1.5">{rev.comment}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
