import React, { useState, useEffect, useCallback } from 'react'
import { Bike, MapPin, Package, IndianRupee, User, ToggleLeft, ToggleRight, CheckCircle2, XCircle } from 'lucide-react'
import api, { formatCurrency, STATUS_LABELS, STATUS_COLORS } from '../services/api'
import { useSocket } from '../context/SocketContext'
import { useToast } from '../components/Toast'

export default function DeliveryDashboard() {
  const { socket } = useSocket()
  const { toast } = useToast()

  const [tab, setTab] = useState('requests') // requests | active | history | profile
  const [partner, setPartner] = useState(null)
  const [requests, setRequests] = useState([])
  const [orders, setOrders] = useState([])
  const [earnings, setEarnings] = useState(null)

  const loadAll = useCallback(async () => {
    try {
      const [pRes, rRes, oRes, eRes] = await Promise.all([
        api.get('/delivery/profile'),
        api.get('/delivery/requests'),
        api.get('/delivery/orders'),
        api.get('/delivery/earnings'),
      ])
      setPartner(pRes.data.partner)
      setRequests(rRes.data.requests || [])
      setOrders(oRes.data.orders || [])
      setEarnings(eRes.data.earnings)
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to load delivery dashboard', 'error')
    }
  }, [toast])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  useEffect(() => {
    if (!socket) return
    const onReq = (order) => {
      toast(`New delivery request from ${order.restaurant_name}!`, 'info')
      loadAll()
    }
    const onTaken = () => loadAll()
    const onUpdate = () => loadAll()
    socket.on('delivery_request', onReq)
    socket.on('delivery_request_taken', onTaken)
    socket.on('order_updated', onUpdate)
    return () => {
      socket.off('delivery_request', onReq)
      socket.off('delivery_request_taken', onTaken)
      socket.off('order_updated', onUpdate)
    }
  }, [socket, loadAll, toast])

  const handleToggleOnline = async () => {
    try {
      const { data } = await api.patch('/delivery/availability', { is_online: !partner.is_online })
      setPartner(data.partner)
      toast(data.message)
      loadAll()
    } catch (err) {
      toast(err.response?.data?.error || 'Could not update status', 'error')
    }
  }

  const handleAccept = async (orderId) => {
    try {
      await api.post(`/delivery/orders/${orderId}/accept`)
      toast('Delivery accepted! Head to restaurant for pickup.')
      setTab('active')
      loadAll()
    } catch (err) {
      toast(err.response?.data?.error || 'Could not accept delivery', 'error')
      loadAll()
    }
  }

  const handleReject = async (orderId) => {
    try {
      await api.post(`/delivery/orders/${orderId}/reject`)
      toast('Request declined')
      loadAll()
    } catch (err) {
      toast(err.response?.data?.error || 'Could not decline', 'error')
    }
  }

  const handleUpdateStatus = async (orderId, status) => {
    try {
      await api.patch(`/delivery/orders/${orderId}/status`, { status })
      toast(`Marked as ${STATUS_LABELS[status] || status}`)
      loadAll()
    } catch (err) {
      toast(err.response?.data?.error || 'Update failed', 'error')
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    try {
      await api.put('/delivery/profile', {
        name: partner.name,
        phone: partner.phone,
        vehicle_type: partner.vehicle_type,
        vehicle_number: partner.vehicle_number,
        license_number: partner.license_number,
        current_location: partner.current_location,
      })
      toast('Profile updated!')
      loadAll()
    } catch {
      toast('Failed to update profile', 'error')
    }
  }

  const activeOrders = orders.filter((o) => ['assigned', 'picked_up', 'out_for_delivery'].includes(o.status))
  const historyOrders = orders.filter((o) => o.status === 'delivered')

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{partner?.name || 'Delivery Partner Portal'}</h1>
          <p className="text-sm text-slate-500">
            {partner?.vehicle_type} • {partner?.vehicle_number} • ★ {partner?.rating}
          </p>
        </div>
        {partner && (
          <button
            onClick={handleToggleOnline}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition ${
              partner.is_online
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
            }`}
          >
            {partner.is_online ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
            {partner.is_online ? 'Online & Ready' : 'Offline'}
          </button>
        )}
      </div>

      {/* Earnings KPIs */}
      {earnings && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Today's Earnings</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">{formatCurrency(earnings.daily)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Weekly Earnings</p>
            <p className="text-2xl font-extrabold text-navy-900 mt-1">{formatCurrency(earnings.weekly)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Monthly Earnings</p>
            <p className="text-2xl font-extrabold text-brand-600 mt-1">{formatCurrency(earnings.monthly)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Total Deliveries</p>
            <p className="text-2xl font-extrabold text-navy-900 mt-1">{earnings.total_deliveries}</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto no-scrollbar">
        {[
          { key: 'requests', label: `Available Requests (${requests.length})`, icon: Package },
          { key: 'active', label: `Active Deliveries (${activeOrders.length})`, icon: Bike },
          { key: 'history', label: `History (${historyOrders.length})`, icon: IndianRupee },
          { key: 'profile', label: 'Vehicle & Profile', icon: User },
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 whitespace-nowrap ${
                tab === t.key ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          )
        })}
      </div>

      {/* Requests */}
      {tab === 'requests' && (
        <div className="space-y-4">
          {!partner?.is_online && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl p-4 text-sm font-medium">
              You are currently <strong>Offline</strong>. Switch Online to accept incoming delivery requests.
            </div>
          )}
          {requests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              No delivery requests ready for pickup right now.
            </div>
          ) : (
            requests.map((req) => (
              <div key={req.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <span className="font-extrabold text-navy-900">{req.order_number}</span>
                    <span className="ml-2 text-xs font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                      Earn {formatCurrency(req.delivery_earning)}
                    </span>
                  </div>
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    {req.payment_method} • Order {formatCurrency(req.total_amount)}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-orange-50 border border-orange-100 rounded-xl">
                    <p className="font-bold text-orange-800 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> Pickup</p>
                    <p className="font-semibold text-navy-900 mt-1">{req.restaurant_name}</p>
                    <p className="text-slate-600">{req.restaurant_address}</p>
                  </div>
                  <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
                    <p className="font-bold text-emerald-800 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> Drop-off</p>
                    <p className="font-semibold text-navy-900 mt-1">{req.customer_name}</p>
                    <p className="text-slate-600">{req.delivery_address}</p>
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => handleReject(req.id)}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Decline
                  </button>
                  <button
                    disabled={!partner?.is_online}
                    onClick={() => handleAccept(req.id)}
                    className="inline-flex items-center gap-1 px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Accept Delivery
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Active Deliveries */}
      {tab === 'active' && (
        <div className="space-y-4">
          {activeOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              You have no active deliveries.
            </div>
          ) : (
            activeOrders.map((o) => (
              <div key={o.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-navy-900">{o.order_number}</span>
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${STATUS_COLORS[o.status]}`}>
                      {STATUS_LABELS[o.status]}
                    </span>
                  </div>
                  <span className="font-bold text-emerald-700 text-sm">Payout: {formatCurrency(o.delivery_earning)}</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <p className="font-bold text-slate-500 uppercase">Pickup Restaurant</p>
                    <p className="font-bold text-navy-900 mt-0.5">{o.restaurant_name}</p>
                    <p className="text-slate-600">{o.restaurant_address} • 📞 {o.restaurant_phone}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl">
                    <p className="font-bold text-slate-500 uppercase">Customer Address</p>
                    <p className="font-bold text-navy-900 mt-0.5">{o.customer_name} • 📞 {o.customer_phone}</p>
                    <p className="text-slate-600">{o.delivery_address}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 justify-end">
                  {o.status === 'assigned' && (
                    <button
                      onClick={() => handleUpdateStatus(o.id, 'picked_up')}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 text-white hover:bg-sky-700"
                    >
                      Mark Picked Up
                    </button>
                  )}
                  {o.status === 'picked_up' && (
                    <button
                      onClick={() => handleUpdateStatus(o.id, 'out_for_delivery')}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-brand-500 text-white hover:bg-brand-600"
                    >
                      Mark Out for Delivery
                    </button>
                  )}
                  {['picked_up', 'out_for_delivery'].includes(o.status) && (
                    <button
                      onClick={() => handleUpdateStatus(o.id, 'delivered')}
                      className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      Mark Delivered
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* History */}
      {tab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="p-4">Order</th>
                <th className="p-4">Restaurant</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Delivered At</th>
                <th className="p-4 text-right">Earned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {historyOrders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="p-4 font-bold text-navy-900">{o.order_number}</td>
                  <td className="p-4 text-slate-600">{o.restaurant_name}</td>
                  <td className="p-4 text-slate-600">{o.customer_name}</td>
                  <td className="p-4 text-xs text-slate-500">{o.delivered_at ? new Date(o.delivered_at).toLocaleString() : '-'}</td>
                  <td className="p-4 text-right font-bold text-emerald-600">{formatCurrency(o.delivery_earning)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Profile */}
      {tab === 'profile' && partner && (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 max-w-lg space-y-4">
          <h3 className="font-extrabold text-lg text-navy-900">Profile & Vehicle Details</h3>
          <div className="grid grid-cols-2 gap-3">
            <input
              value={partner.name || ''}
              onChange={(e) => setPartner({ ...partner, name: e.target.value })}
              placeholder="Full Name"
              className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            />
            <input
              value={partner.phone || ''}
              onChange={(e) => setPartner({ ...partner, phone: e.target.value })}
              placeholder="Phone"
              className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={partner.vehicle_type || 'Bike'}
              onChange={(e) => setPartner({ ...partner, vehicle_type: e.target.value })}
              className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            >
              <option>Bike</option>
              <option>Scooter</option>
              <option>EV Scooter</option>
              <option>Bicycle</option>
            </select>
            <input
              value={partner.vehicle_number || ''}
              onChange={(e) => setPartner({ ...partner, vehicle_number: e.target.value })}
              placeholder="Vehicle Number"
              className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            />
          </div>
          <input
            value={partner.license_number || ''}
            onChange={(e) => setPartner({ ...partner, license_number: e.target.value })}
            placeholder="License Number"
            className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5"
          />
          <input
            value={partner.current_location || ''}
            onChange={(e) => setPartner({ ...partner, current_location: e.target.value })}
            placeholder="Current Operating Area"
            className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5"
          />
          <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl text-sm">
            Save Details
          </button>
        </form>
      )}
    </div>
  )
}
