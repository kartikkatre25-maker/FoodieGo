import React, { useState, useEffect, useCallback } from 'react'
import {
  TrendingUp,
  ShoppingBag,
  Utensils,
  Store,
  Plus,
  Pencil,
  Trash2,
  Bike,
  ToggleLeft,
  ToggleRight,
  Upload,
} from 'lucide-react'
import api, { formatCurrency, getImageUrl, STATUS_LABELS, STATUS_COLORS } from '../services/api'
import { useSocket } from '../context/SocketContext'
import { useToast } from '../components/Toast'

export default function RestaurantDashboard() {
  const { socket } = useSocket()
  const { toast } = useToast()

  const [tab, setTab] = useState('orders') // orders | menu | analytics | profile
  const [profile, setProfile] = useState(null)
  const [foods, setFoods] = useState([])
  const [categories, setCategories] = useState([])
  const [orders, setOrders] = useState([])
  const [analytics, setAnalytics] = useState(null)

  const [foodModal, setFoodModal] = useState(false)
  const [editingFood, setEditingFood] = useState(null)
  const [foodForm, setFoodForm] = useState({
    name: '',
    description: '',
    category_id: '',
    price: '',
    quantity: 30,
    is_veg: true,
    is_available: true,
  })
  const [foodImage, setFoodImage] = useState(null)

  const loadAll = useCallback(async () => {
    try {
      const [pRes, fRes, cRes, oRes, aRes] = await Promise.all([
        api.get('/restaurant/profile'),
        api.get('/restaurant/foods'),
        api.get('/categories'),
        api.get('/restaurant/orders'),
        api.get('/restaurant/analytics'),
      ])
      setProfile(pRes.data.restaurant)
      setFoods(fRes.data.foods || [])
      setCategories(cRes.data.categories || [])
      setOrders(oRes.data.orders || [])
      setAnalytics(aRes.data.analytics)
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to load restaurant dashboard', 'error')
    }
  }, [toast])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  useEffect(() => {
    if (!socket) return
    const handleNew = (order) => {
      toast(`New order received: ${order.order_number}!`, 'info')
      loadAll()
    }
    const handleUpdate = () => loadAll()
    socket.on('new_order', handleNew)
    socket.on('order_updated', handleUpdate)
    return () => {
      socket.off('new_order', handleNew)
      socket.off('order_updated', handleUpdate)
    }
  }, [socket, loadAll, toast])

  const updateOrderStatus = async (orderId, status) => {
    try {
      await api.patch(`/restaurant/orders/${orderId}/status`, { status })
      toast(`Order marked as ${STATUS_LABELS[status] || status}`)
      loadAll()
    } catch (err) {
      toast(err.response?.data?.error || 'Status update failed', 'error')
    }
  }

  const openFoodModal = (food = null) => {
    setEditingFood(food)
    setFoodImage(null)
    if (food) {
      setFoodForm({
        name: food.name,
        description: food.description || '',
        category_id: food.category_id || '',
        price: food.price,
        quantity: food.quantity,
        is_veg: food.is_veg,
        is_available: food.raw_is_available,
      })
    } else {
      setFoodForm({
        name: '',
        description: '',
        category_id: categories[0]?.id || '',
        price: '',
        quantity: 30,
        is_veg: true,
        is_available: true,
      })
    }
    setFoodModal(true)
  }

  const handleSaveFood = async (e) => {
    e.preventDefault()
    const fd = new FormData()
    Object.entries(foodForm).forEach(([k, v]) => fd.append(k, String(v)))
    if (foodImage) fd.append('image', foodImage)

    try {
      if (editingFood) {
        await api.put(`/restaurant/foods/${editingFood.id}`, fd)
        toast('Food item updated!')
      } else {
        await api.post('/restaurant/foods', fd)
        toast('Food item added!')
      }
      setFoodModal(false)
      loadAll()
    } catch (err) {
      toast(err.response?.data?.error || 'Could not save food item', 'error')
    }
  }

  const handleDeleteFood = async (id) => {
    if (!window.confirm('Delete this food item?')) return
    try {
      await api.delete(`/restaurant/foods/${id}`)
      toast('Item deleted')
      loadAll()
    } catch {
      toast('Failed to delete item', 'error')
    }
  }

  const handleToggleFood = async (id) => {
    try {
      await api.patch(`/restaurant/foods/${id}/toggle`)
      loadAll()
    } catch {
      toast('Could not toggle availability', 'error')
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    try {
      await api.put('/restaurant/profile', {
        name: profile.name,
        description: profile.description,
        cuisine_type: profile.cuisine_type,
        address: profile.address,
        city: profile.city,
        phone: profile.phone,
        is_open: profile.is_open,
        delivery_time_mins: profile.delivery_time_mins,
      })
      toast('Restaurant profile updated!')
      loadAll()
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to update profile', 'error')
    }
  }

  const maxSales = Math.max(...(analytics?.daily_breakdown || []).map((d) => d.sales), 100)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-extrabold text-navy-900">{profile?.name || 'Restaurant Dashboard'}</h1>
            {profile && !profile.is_approved && (
              <span className="text-xs font-bold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full">
                Pending Admin Approval
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">{profile?.cuisine_type} • {profile?.address}</p>
        </div>
        {profile && (
          <button
            onClick={async () => {
              await api.put('/restaurant/profile', { is_open: !profile.is_open })
              toast(`Restaurant is now ${!profile.is_open ? 'OPEN' : 'CLOSED'}`)
              loadAll()
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
              profile.is_open
                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
            }`}
          >
            {profile.is_open ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
            {profile.is_open ? 'Accepting Orders' : 'Closed'}
          </button>
        )}
      </div>

      {/* KPI Cards */}
      {analytics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Today's Sales</p>
            <p className="text-2xl font-extrabold text-navy-900 mt-1">{formatCurrency(analytics.daily_sales)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Monthly Sales</p>
            <p className="text-2xl font-extrabold text-brand-600 mt-1">{formatCurrency(analytics.monthly_sales)}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Active Orders</p>
            <p className="text-2xl font-extrabold text-navy-900 mt-1">{analytics.active_orders}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">Menu Items / Rating</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">
              {analytics.total_menu_items} <span className="text-sm text-amber-600">★ {analytics.rating}</span>
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto no-scrollbar">
        {[
          { key: 'orders', label: 'Orders', icon: ShoppingBag },
          { key: 'menu', label: `Menu (${foods.length})`, icon: Utensils },
          { key: 'analytics', label: 'Sales Analytics', icon: TrendingUp },
          { key: 'profile', label: 'Profile', icon: Store },
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-bold border-b-2 whitespace-nowrap ${
                tab === t.key ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          )
        })}
      </div>

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              No orders received yet.
            </div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-navy-900">{o.order_number}</span>
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${STATUS_COLORS[o.status]}`}>
                        {STATUS_LABELS[o.status] || o.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      Customer: <strong>{o.customer_name}</strong> ({o.customer_phone}) • {o.delivery_address}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-lg text-navy-900">{formatCurrency(o.subtotal)}</p>
                    <p className="text-[11px] text-slate-400">Food Subtotal</p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1">
                  {o.items.map((item) => (
                    <div key={item.id} className="flex justify-between">
                      <span><strong>{item.quantity}x</strong> {item.food_name}</span>
                      <span>{formatCurrency(item.subtotal)}</span>
                    </div>
                  ))}
                </div>

                {o.delivery_partner && (
                  <div className="flex items-center gap-2 text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl">
                    <Bike className="w-4 h-4" />
                    <span>
                      Assigned Partner: <strong>{o.delivery_partner.name}</strong> ({o.delivery_partner.vehicle_number}) • 📞 {o.delivery_partner.phone}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 justify-end">
                  {o.status === 'placed' && (
                    <>
                      <button
                        onClick={() => updateOrderStatus(o.id, 'rejected')}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                      >
                        Reject Order
                      </button>
                      <button
                        onClick={() => updateOrderStatus(o.id, 'accepted')}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        Accept Order
                      </button>
                    </>
                  )}
                  {o.status === 'accepted' && (
                    <button
                      onClick={() => updateOrderStatus(o.id, 'preparing')}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700"
                    >
                      Start Preparing
                    </button>
                  )}
                  {['accepted', 'preparing'].includes(o.status) && (
                    <button
                      onClick={() => updateOrderStatus(o.id, 'ready_for_pickup')}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-brand-500 text-white hover:bg-brand-600"
                    >
                      Mark Ready for Pickup
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Menu Tab */}
      {tab === 'menu' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => openFoodModal()}
              className="inline-flex items-center gap-1.5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-sm px-4 py-2.5 rounded-xl shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add Food Item
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {foods.map((food) => (
              <div key={food.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
                <img src={getImageUrl(food.image_url)} alt={food.name} className="h-36 w-full object-cover" />
                <div className="p-4 flex-1 flex flex-col space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h3 className="font-bold text-sm text-navy-900">{food.name}</h3>
                      <p className="text-[11px] text-slate-500">{food.category_name} • {food.is_veg ? 'Veg' : 'Non-Veg'}</p>
                    </div>
                    <span className="font-extrabold text-sm text-brand-600">{formatCurrency(food.price)}</span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2">{food.description}</p>
                  <div className="mt-auto pt-2 flex items-center justify-between border-t border-slate-100">
                    <button
                      onClick={() => handleToggleFood(food.id)}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                        food.raw_is_available ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {food.raw_is_available ? `Available (${food.quantity})` : 'Disabled'}
                    </button>
                    <div className="flex gap-1">
                      <button onClick={() => openFoodModal(food)} className="p-1.5 rounded-lg hover:bg-slate-100 text-navy-700">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDeleteFood(food.id)} className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analytics Tab */}
      {tab === 'analytics' && analytics && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <h3 className="font-extrabold text-lg text-navy-900">Last 7 Days Sales (Food Subtotal)</h3>
          <div className="flex items-end gap-3 h-52 pt-4">
            {analytics.daily_breakdown.map((d) => (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[10px] font-bold text-navy-700">{formatCurrency(d.sales)}</span>
                <div
                  className="w-full max-w-[48px] bg-gradient-to-t from-brand-600 to-brand-400 rounded-t-xl transition-all"
                  style={{ height: `${Math.max((d.sales / maxSales) * 100, 4)}%` }}
                />
                <span className="text-[11px] font-medium text-slate-500">{d.date}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Profile Tab */}
      {tab === 'profile' && profile && (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 max-w-xl space-y-4">
          <h3 className="font-extrabold text-lg text-navy-900">Restaurant Profile</h3>
          <input
            value={profile.name}
            onChange={(e) => setProfile({ ...profile, name: e.target.value })}
            placeholder="Restaurant Name"
            className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5"
          />
          <textarea
            value={profile.description || ''}
            onChange={(e) => setProfile({ ...profile, description: e.target.value })}
            placeholder="Description"
            rows={2}
            className="w-full text-sm border border-slate-200 rounded-xl p-3"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={profile.cuisine_type || ''}
              onChange={(e) => setProfile({ ...profile, cuisine_type: e.target.value })}
              placeholder="Cuisine"
              className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            />
            <input
              value={profile.phone || ''}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              placeholder="Phone"
              className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            />
          </div>
          <input
            value={profile.address || ''}
            onChange={(e) => setProfile({ ...profile, address: e.target.value })}
            placeholder="Address"
            className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={profile.city || ''}
              onChange={(e) => setProfile({ ...profile, city: e.target.value })}
              placeholder="City"
              className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            />
            <input
              type="number"
              value={profile.delivery_time_mins || 30}
              onChange={(e) => setProfile({ ...profile, delivery_time_mins: e.target.value })}
              placeholder="Delivery mins"
              className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            />
          </div>
          <button type="submit" className="bg-brand-500 hover:bg-brand-600 text-white font-bold px-5 py-2.5 rounded-xl text-sm">
            Save Restaurant Profile
          </button>
        </form>
      )}

      {/* Food Modal */}
      {foodModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/60 p-4">
          <form onSubmit={handleSaveFood} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h3 className="font-extrabold text-lg text-navy-900">
              {editingFood ? 'Edit Food Item' : 'Add New Food Item'}
            </h3>
            <input
              required
              value={foodForm.name}
              onChange={(e) => setFoodForm({ ...foodForm, name: e.target.value })}
              placeholder="Dish Name *"
              className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5"
            />
            <textarea
              value={foodForm.description}
              onChange={(e) => setFoodForm({ ...foodForm, description: e.target.value })}
              placeholder="Description"
              rows={2}
              className="w-full text-sm border border-slate-200 rounded-xl p-3"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={foodForm.category_id}
                onChange={(e) => setFoodForm({ ...foodForm, category_id: e.target.value })}
                className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
              >
                <option value="">Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <input
                type="number"
                required
                min="1"
                value={foodForm.price}
                onChange={(e) => setFoodForm({ ...foodForm, price: e.target.value })}
                placeholder="Price (₹) *"
                className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 items-center">
              <input
                type="number"
                min="0"
                value={foodForm.quantity}
                onChange={(e) => setFoodForm({ ...foodForm, quantity: e.target.value })}
                placeholder="Stock Quantity"
                className="text-sm border border-slate-200 rounded-xl px-3 py-2.5"
              />
              <label className="flex items-center gap-2 text-xs font-bold text-navy-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={foodForm.is_veg}
                  onChange={(e) => setFoodForm({ ...foodForm, is_veg: e.target.checked })}
                  className="accent-emerald-600"
                />
                Vegetarian Dish
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 border border-dashed border-slate-300 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
              <Upload className="w-4 h-4 text-brand-500" />
              <span>{foodImage ? foodImage.name : 'Upload local image (saved in backend/uploads/)'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setFoodImage(e.target.files?.[0] || null)}
              />
            </label>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setFoodModal(false)} className="px-4 py-2 text-sm font-semibold text-slate-600">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl text-sm font-bold bg-brand-500 hover:bg-brand-600 text-white">
                {editingFood ? 'Update Item' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
