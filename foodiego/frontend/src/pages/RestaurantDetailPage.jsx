import React, { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Star, Clock, MapPin, Phone, Plus, ArrowLeft } from 'lucide-react'
import api, { formatCurrency, getImageUrl } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../components/Toast'

export default function RestaurantDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { addItem, setDrawerOpen } = useCart()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [restaurant, setRestaurant] = useState(null)
  const [vegOnly, setVegOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [conflictModal, setConflictModal] = useState(null)

  useEffect(() => {
    setLoading(true)
    api
      .get(`/restaurants/${id}`)
      .then(({ data }) => setRestaurant(data.restaurant))
      .catch(() => toast('Restaurant not found', 'error'))
      .finally(() => setLoading(false))
  }, [id, toast])

  const handleAdd = async (food, replace = false) => {
    if (!user) {
      toast('Please sign in as a customer to order', 'info')
      navigate('/login/customer')
      return
    }
    if (user.role !== 'customer') {
      toast('Please use a customer account to place orders', 'info')
      return
    }
    try {
      await addItem(food.id, 1, replace)
      toast(`Added ${food.name} to cart`)
      setConflictModal(null)
    } catch (err) {
      if (err.response?.data?.code === 'DIFFERENT_RESTAURANT') {
        setConflictModal({
          food,
          current: err.response.data.current_restaurant,
          next: err.response.data.new_restaurant,
        })
      } else {
        toast(err.response?.data?.error || 'Could not add item', 'error')
      }
    }
  }

  if (loading) {
    return <div className="max-w-5xl mx-auto p-8 text-center text-slate-500">Loading menu...</div>
  }
  if (!restaurant) {
    return (
      <div className="max-w-5xl mx-auto p-12 text-center">
        <p className="font-bold text-navy-900">Restaurant not found.</p>
        <Link to="/" className="text-brand-600 text-sm font-semibold hover:underline mt-2 inline-block">
          ← Back to home
        </Link>
      </div>
    )
  }

  const items = (restaurant.food_items || []).filter((i) => (!vegOnly ? true : i.is_veg))

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-700 hover:text-brand-600">
        <ArrowLeft className="w-4 h-4" /> Back to restaurants
      </Link>

      {/* Header card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden grid md:grid-cols-3">
        <img
          src={getImageUrl(restaurant.image_url)}
          alt={restaurant.name}
          className="h-56 md:h-full w-full object-cover"
        />
        <div className="p-6 md:col-span-2 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${restaurant.is_open ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                {restaurant.is_open ? 'Open Now' : 'Closed'}
              </span>
              <span className="text-xs font-semibold text-brand-600 bg-brand-50 px-2.5 py-0.5 rounded-full">
                {restaurant.cuisine_type}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 mt-2">{restaurant.name}</h1>
            <p className="text-sm text-slate-600 mt-1">{restaurant.description}</p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600 pt-3 border-t border-slate-100">
            <span className="flex items-center gap-1 text-amber-700">
              <Star className="w-4 h-4 fill-amber-500 text-amber-500" /> {restaurant.rating} ({restaurant.total_reviews} reviews)
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-4 h-4 text-brand-500" /> {restaurant.delivery_time_mins} mins delivery
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4 text-slate-400" /> {restaurant.address}, {restaurant.city}
            </span>
            <span className="flex items-center gap-1">
              <Phone className="w-4 h-4 text-slate-400" /> {restaurant.phone}
            </span>
          </div>
        </div>
      </div>

      {/* Menu */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-navy-900">Menu ({items.length})</h2>
          <label className="inline-flex items-center gap-2 text-xs font-bold bg-white border border-slate-200 px-3 py-2 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={vegOnly}
              onChange={(e) => setVegOnly(e.target.checked)}
              className="accent-emerald-600"
            />
            Veg Only
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((food) => (
            <div
              key={food.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-4 shadow-sm hover:shadow-md transition"
            >
              <img
                src={getImageUrl(food.image_url)}
                alt={food.name}
                className="w-24 h-24 rounded-xl object-cover shrink-0"
              />
              <div className="flex-1 flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${food.is_veg ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                  <h3 className="font-bold text-navy-900 text-sm">{food.name}</h3>
                </div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{food.description}</p>
                <div className="mt-auto pt-2 flex items-center justify-between">
                  <span className="font-extrabold text-navy-900 text-sm">{formatCurrency(food.price)}</span>
                  <button
                    disabled={!food.is_available || !restaurant.is_open}
                    onClick={() => handleAdd(food)}
                    className="inline-flex items-center gap-1 bg-brand-500 hover:bg-brand-600 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add to Cart
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Reviews */}
      {restaurant.reviews?.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold text-navy-900">Customer Reviews</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {restaurant.reviews.map((rev) => (
              <div key={rev.id} className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm text-navy-900">{rev.customer_name}</p>
                  <span className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded">
                    <Star className="w-3 h-3 fill-emerald-600 text-emerald-600" /> {rev.restaurant_rating}/5
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5">{rev.comment}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {conflictModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/60 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-lg text-navy-900">Replace cart items?</h3>
            <p className="text-sm text-slate-600">
              Your cart has items from <strong>{conflictModal.current}</strong>. Replace with items from <strong>{conflictModal.next}</strong>?
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConflictModal(null)} className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Cancel
              </button>
              <button
                onClick={async () => {
                  await handleAdd(conflictModal.food, true)
                  setDrawerOpen(true)
                }}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-brand-500 text-white"
              >
                Replace Cart
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
