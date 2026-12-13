import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Package, MapPin, User, Star, Plus, Trash2, XCircle, Bike, Flag } from 'lucide-react'
import api, { formatCurrency, STATUS_LABELS, STATUS_COLORS } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import { useToast } from '../components/Toast'
import OrderTimeline from '../components/OrderTimeline'

export default function CustomerDashboard() {
  const { user, refreshMe } = useAuth()
  const { socket } = useSocket()
  const { toast } = useToast()

  const [tab, setTab] = useState('orders') // orders | addresses | profile
  const [orders, setOrders] = useState([])
  const [addresses, setAddresses] = useState([])
  const [loading, setLoading] = useState(true)

  const [reviewModal, setReviewModal] = useState(null)
  const [revForm, setRevForm] = useState({ restaurant_rating: 5, delivery_rating: 5, comment: '', complaint_flag: false })

  const [addrForm, setAddrForm] = useState({ label: 'Home', address_line: '', city: 'Bengaluru', pincode: '560001', landmark: '', is_default: false })
  const [profileForm, setProfileForm] = useState({ name: user?.name || '', phone: user?.phone || '' })

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [ordRes, addrRes] = await Promise.all([
        api.get('/customer/orders'),
        api.get('/customer/addresses'),
      ])
      setOrders(ordRes.data.orders || [])
      setAddresses(addrRes.data.addresses || [])
    } catch {
      toast('Failed to load customer dashboard', 'error')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (!socket) return
    const handleUpdate = (updatedOrder) => {
      setOrders((prev) => {
        const idx = prev.findIndex((o) => o.id === updatedOrder.id)
        if (idx >= 0) {
          const copy = [...prev]
          copy[idx] = updatedOrder
          return copy
        }
        return [updatedOrder, ...prev]
      })
      toast(`Order ${updatedOrder.order_number}: ${STATUS_LABELS[updatedOrder.status] || updatedOrder.status}`, 'info')
    }
    socket.on('order_updated', handleUpdate)
    socket.on('new_order', handleUpdate)
    return () => {
      socket.off('order_updated', handleUpdate)
      socket.off('new_order', handleUpdate)
    }
  }, [socket, toast])

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return
    try {
      await api.post(`/customer/orders/${orderId}/cancel`, { reason: 'Cancelled by customer' })
      toast('Order cancelled')
      loadData()
    } catch (err) {
      toast(err.response?.data?.error || 'Could not cancel order', 'error')
    }
  }

  const handleSubmitReview = async (e) => {
    e.preventDefault()
    try {
      await api.post(`/customer/orders/${reviewModal.id}/review`, revForm)
      toast('Thank you for rating!')
      setReviewModal(null)
      setRevForm({ restaurant_rating: 5, delivery_rating: 5, comment: '', complaint_flag: false })
      loadData()
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to submit review', 'error')
    }
  }

  const handleAddAddress = async (e) => {
    e.preventDefault()
    try {
      await api.post('/customer/addresses', addrForm)
      toast('Address added!')
      setAddrForm({ label: 'Home', address_line: '', city: 'Bengaluru', pincode: '560001', landmark: '', is_default: false })
      loadData()
    } catch (err) {
      toast(err.response?.data?.error || 'Could not add address', 'error')
    }
  }

  const handleDeleteAddress = async (id) => {
    try {
      await api.delete(`/customer/addresses/${id}`)
      toast('Address deleted')
      loadData()
    } catch {
      toast('Failed to delete address', 'error')
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    try {
      await api.put('/auth/profile', profileForm)
      await refreshMe()
      toast('Profile updated!')
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to update profile', 'error')
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Hello, {user?.name}</h1>
          <p className="text-sm text-slate-500">Track your live orders, manage addresses & rate your meals</p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold px-4 py-2.5 rounded-xl shadow-sm"
        >
          + Order More Food
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto no-scrollbar">
        {[
          { key: 'orders', label: `Orders (${orders.length})`, icon: Package },
          { key: 'addresses', label: `Addresses (${addresses.length})`, icon: MapPin },
          { key: 'profile', label: 'My Profile', icon: User },
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 whitespace-nowrap transition ${
                tab === t.key ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-navy-900'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          )
        })}
      </div>

      {tab === 'orders' && (
        <div className="space-y-4">
          {loading ? (
            <div className="p-8 text-center text-slate-500">Loading your orders...</div>
          ) : orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <p className="font-bold text-navy-900">No orders yet</p>
              <Link to="/" className="text-brand-600 text-sm font-semibold hover:underline mt-2 inline-block">
                Explore restaurants →
              </Link>
            </div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-navy-900">{order.order_number}</span>
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${STATUS_COLORS[order.status] || 'bg-slate-100'}`}>
                        {STATUS_LABELS[order.status] || order.status}
                      </span>
                      <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {order.payment_method} • {order.payment_status}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-brand-600 mt-1">{order.restaurant_name}</p>
                    <p className="text-xs text-slate-500">{order.delivery_address}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-extrabold text-navy-900">{formatCurrency(order.total_amount)}</p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(order.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                <OrderTimeline status={order.status} />

                <div className="bg-slate-50 rounded-xl p-3 space-y-1">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between text-xs text-navy-800">
                      <span>
                        <strong className="text-brand-600">{item.quantity}x</strong> {item.food_name}
                      </span>
                      <span className="font-semibold">{formatCurrency(item.subtotal)}</span>
                    </div>
                  ))}
                  {order.discount_amount > 0 && (
                    <div className="flex justify-between text-xs text-emerald-700 font-semibold pt-1 border-t border-slate-200">
                      <span>Coupon ({order.coupon_code})</span>
                      <span>-{formatCurrency(order.discount_amount)}</span>
                    </div>
                  )}
                </div>

                {order.delivery_partner && (
                  <div className="flex items-center gap-2 text-xs text-slate-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                    <Bike className="w-4 h-4 text-emerald-600" />
                    <span>
                      Partner: <strong>{order.delivery_partner.name}</strong> ({order.delivery_partner.vehicle_type} • {order.delivery_partner.vehicle_number}) • 📞 {order.delivery_partner.phone}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 justify-end pt-1">
                  {['placed', 'accepted'].includes(order.status) && (
                    <button
                      onClick={() => handleCancelOrder(order.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3.5 py-2 rounded-xl"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel Order
                    </button>
                  )}
                  {order.status === 'delivered' && !order.has_review && (
                    <button
                      onClick={() => setReviewModal(order)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-white bg-brand-500 hover:bg-brand-600 px-4 py-2 rounded-xl"
                    >
                      <Star className="w-3.5 h-3.5" /> Rate & Review
                    </button>
                  )}
                  {order.has_review && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">
                      <Star className="w-3.5 h-3.5 fill-emerald-600 text-emerald-600" /> Rated {order.review?.restaurant_rating}/5
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-3">
            {addresses.map((addr) => (
              <div key={addr.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex justify-between items-start gap-3">
                <div>
                  <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-brand-50 text-brand-700">
                    {addr.label}
                  </span>
                  <p className="text-sm text-navy-900 mt-1.5 font-medium">{addr.full_address}</p>
                </div>
                <button
                  onClick={() => handleDeleteAddress(addr.id)}
                  className="text-slate-400 hover:text-rose-600 p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <h3 className="font-bold text-navy-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-brand-500" /> Add New Address
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={addrForm.label}
                onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                className="text-sm border border-slate-200 rounded-xl px-3 py-2"
              >
                <option>Home</option>
                <option>Work</option>
                <option>Other</option>
              </select>
              <input
                value={addrForm.pincode}
                onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                placeholder="Pincode"
                className="text-sm border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <input
              required
              value={addrForm.address_line}
              onChange={(e) => setAddrForm({ ...addrForm, address_line: e.target.value })}
              placeholder="House/Flat No, Street, Area *"
              className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={addrForm.city}
                onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                placeholder="City"
                className="text-sm border border-slate-200 rounded-xl px-3 py-2"
              />
              <input
                value={addrForm.landmark}
                onChange={(e) => setAddrForm({ ...addrForm, landmark: e.target.value })}
                placeholder="Landmark"
                className="text-sm border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <button type="submit" className="w-full bg-brand-500 hover:bg-brand-600 text-white font-bold py-2.5 rounded-xl text-sm">
              Save Address
            </button>
          </form>
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md space-y-4">
          <h3 className="font-bold text-lg text-navy-900">Profile Settings</h3>
          <div>
            <label className="text-xs font-semibold text-slate-600">Full Name</label>
            <input
              required
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="mt-1 w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Email (read-only)</label>
            <input
              disabled
              value={user?.email || ''}
              className="mt-1 w-full text-sm border border-slate-200 bg-slate-50 text-slate-500 rounded-xl px-3 py-2.5"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Phone</label>
            <input
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              className="mt-1 w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            />
          </div>
          <button type="submit" className="bg-brand-500 hover:bg-brand-600 text-white font-bold px-5 py-2.5 rounded-xl text-sm">
            Save Changes
          </button>
        </form>
      )}

      {/* Review Modal */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/60 p-4">
          <form onSubmit={handleSubmitReview} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-lg text-navy-900">Rate {reviewModal.restaurant_name}</h3>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-600">Restaurant Rating</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    onClick={() => setRevForm({ ...revForm, restaurant_rating: n })}
                    className={`w-10 h-10 rounded-xl font-bold border ${
                      revForm.restaurant_rating >= n ? 'bg-amber-400 text-white border-amber-400' : 'bg-slate-50 text-slate-500'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            {reviewModal.delivery_partner && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600">Delivery Partner Rating ({reviewModal.delivery_partner.name})</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      type="button"
                      key={n}
                      onClick={() => setRevForm({ ...revForm, delivery_rating: n })}
                      className={`w-10 h-10 rounded-xl font-bold border ${
                        revForm.delivery_rating >= n ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-slate-50 text-slate-500'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <textarea
              value={revForm.comment}
              onChange={(e) => setRevForm({ ...revForm, comment: e.target.value })}
              placeholder="Share your feedback..."
              rows={3}
              className="w-full text-sm border border-slate-200 rounded-xl p-3"
            />
            <label className="flex items-center gap-2 text-xs font-semibold text-rose-700 cursor-pointer">
              <input
                type="checkbox"
                checked={revForm.complaint_flag}
                onChange={(e) => setRevForm({ ...revForm, complaint_flag: e.target.checked })}
                className="accent-rose-600"
              />
              <Flag className="w-3.5 h-3.5" /> Flag this as a complaint for Admin review
            </label>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setReviewModal(null)} className="px-4 py-2 text-sm font-semibold text-slate-600">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl text-sm font-bold bg-brand-500 hover:bg-brand-600 text-white">
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
