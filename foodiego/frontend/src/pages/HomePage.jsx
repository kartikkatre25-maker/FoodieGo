import React, { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Search,
  Star,
  Clock,
  SlidersHorizontal,
  Plus,
  Flame,
  Sparkles,
  Tag,
  MapPin,
} from 'lucide-react'
import api, { formatCurrency, getImageUrl } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../components/Toast'

export default function HomePage() {
  const { user } = useAuth()
  const { addItem, setDrawerOpen } = useCart()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [categories, setCategories] = useState([])
  const [restaurants, setRestaurants] = useState([])
  const [foods, setFoods] = useState([])
  const [coupons, setCoupons] = useState([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [vegFilter, setVegFilter] = useState('all') // all | true | false
  const [maxPrice, setMaxPrice] = useState('')
  const [availableOnly, setAvailableOnly] = useState(true)
  const [conflictModal, setConflictModal] = useState(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [catRes, restRes, foodRes, coupRes] = await Promise.all([
        api.get('/categories'),
        api.get('/restaurants', { params: search ? { search } : {} }),
        api.get('/foods', {
          params: {
            search: search || undefined,
            category_id: selectedCategory || undefined,
            is_veg: vegFilter !== 'all' ? vegFilter : undefined,
            max_price: maxPrice || undefined,
            available_only: availableOnly ? 'true' : undefined,
          },
        }),
        api.get('/coupons/active'),
      ])
      setCategories(catRes.data.categories || [])
      setRestaurants(restRes.data.restaurants || [])
      setFoods(foodRes.data.foods || [])
      setCoupons(coupRes.data.coupons || [])
    } catch {
      toast('Could not load data from local Flask backend. Ensure backend is running.', 'error')
    } finally {
      setLoading(false)
    }
  }, [search, selectedCategory, vegFilter, maxPrice, availableOnly, toast])

  useEffect(() => {
    const t = setTimeout(fetchData, 200)
    return () => clearTimeout(t)
  }, [fetchData])

  const handleAddToCart = async (food, replace = false) => {
    if (!user) {
      toast('Please sign in as a customer to add food to cart', 'info')
      navigate('/login/customer')
      return
    }
    if (user.role !== 'customer') {
      toast('Switch to a Customer account to order food', 'info')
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

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Hero Banner */}
      <section className="bg-gradient-to-br from-navy-900 via-navy-800 to-brand-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 bg-white/15 backdrop-blur px-3 py-1 rounded-full text-xs font-semibold text-brand-100 mb-4">
              <Sparkles className="w-3.5 h-3.5" /> 100% Local SQLite Powered • Real-Time Tracking
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Craving something <span className="text-brand-400">delicious</span>? Delivered fast.
            </h1>
            <p className="text-slate-200 mt-3 text-sm sm:text-base max-w-xl">
              Discover top local restaurants, browse curated dishes, apply exclusive coupons, and track your order live from kitchen to doorstep.
            </p>

            {/* Search bar */}
            <div className="mt-6 flex items-center bg-white rounded-2xl p-1.5 shadow-xl max-w-xl">
              <Search className="w-5 h-5 text-slate-400 ml-3 shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search restaurants, biryani, pizza, dosa..."
                className="flex-1 px-3 py-2.5 text-sm text-navy-900 focus:outline-none"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="text-xs text-slate-400 hover:text-navy-700 px-2"
                >
                  Clear
                </button>
              )}
              <button
                onClick={fetchData}
                className="bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold px-5 py-2.5 rounded-xl transition"
              >
                Search
              </button>
            </div>

            {/* Coupon strip */}
            {coupons.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {coupons.slice(0, 3).map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 px-3 py-1 rounded-xl text-xs font-medium"
                  >
                    <Tag className="w-3 h-3 text-brand-300" />
                    <strong className="text-white">{c.code}</strong>: {c.description}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-12">
        {/* Categories */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-extrabold text-navy-900">Browse by Category</h2>
            {selectedCategory && (
              <button
                onClick={() => setSelectedCategory('')}
                className="text-xs font-bold text-brand-600 hover:underline"
              >
                Show all categories
              </button>
            )}
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {categories.map((cat) => {
              const active = String(selectedCategory) === String(cat.id)
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(active ? '' : cat.id)}
                  className={`shrink-0 w-28 sm:w-32 rounded-2xl overflow-hidden border-2 transition text-left bg-white shadow-sm hover:shadow-md ${
                    active ? 'border-brand-500 ring-2 ring-brand-200' : 'border-transparent'
                  }`}
                >
                  <img
                    src={getImageUrl(cat.image_url)}
                    alt={cat.name}
                    className="w-full h-20 object-cover"
                  />
                  <div className="p-2 text-center">
                    <p className="text-xs font-bold text-navy-900 truncate">{cat.name}</p>
                    <p className="text-[10px] text-slate-400">{cat.item_count} items</p>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Restaurants Grid */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-extrabold text-navy-900 flex items-center gap-2">
              <Flame className="w-5 h-5 text-brand-500" /> Top Local Restaurants
            </h2>
            <span className="text-xs font-semibold text-slate-500">{restaurants.length} restaurants</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {restaurants.map((r) => (
              <Link
                key={r.id}
                to={`/restaurant/${r.id}`}
                className="group bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition flex flex-col"
              >
                <div className="relative h-40 overflow-hidden">
                  <img
                    src={getImageUrl(r.image_url)}
                    alt={r.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shadow ${
                        r.is_open ? 'bg-emerald-500 text-white' : 'bg-slate-800 text-white'
                      }`}
                    >
                      {r.is_open ? 'OPEN' : 'CLOSED'}
                    </span>
                  </div>
                  <div className="absolute bottom-2.5 right-2.5 bg-white/95 backdrop-blur px-2 py-1 rounded-lg flex items-center gap-1 text-xs font-bold text-navy-900 shadow">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    {r.rating}
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="font-bold text-base text-navy-900 truncate group-hover:text-brand-600 transition">
                    {r.name}
                  </h3>
                  <p className="text-xs text-slate-500 truncate mt-0.5">{r.cuisine_type}</p>
                  <div className="mt-auto pt-3 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100">
                    <span className="flex items-center gap-1 font-medium">
                      <Clock className="w-3.5 h-3.5 text-brand-500" /> {r.delivery_time_mins} mins
                    </span>
                    <span className="flex items-center gap-1 truncate max-w-[120px]">
                      <MapPin className="w-3 h-3" /> {r.city}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Food Explorer with Filters */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-xl font-extrabold text-navy-900">Popular Dishes</h2>
              <p className="text-xs text-slate-500">{foods.length} dishes matching your filters</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 mr-1">
                <SlidersHorizontal className="w-3.5 h-3.5" /> Filter:
              </span>
              {[
                { val: 'all', label: 'All' },
                { val: 'true', label: 'Veg Only' },
                { val: 'false', label: 'Non-Veg' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  onClick={() => setVegFilter(opt.val)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    vegFilter === opt.val
                      ? opt.val === 'true'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : opt.val === 'false'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-navy-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <select
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-navy-700 focus:outline-none"
              >
                <option value="">Any Price</option>
                <option value="150">Under ₹150</option>
                <option value="250">Under ₹250</option>
                <option value="350">Under ₹350</option>
                <option value="500">Under ₹500</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-700 bg-white border border-slate-200 px-3 py-1.5 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="accent-brand-500"
                />
                Available only
              </label>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : foods.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <p className="font-bold text-navy-900">No dishes match your filters.</p>
              <p className="text-sm text-slate-500 mt-1">Try clearing search or increasing max price.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {foods.map((food) => (
                <div
                  key={food.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg transition overflow-hidden flex flex-col"
                >
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={getImageUrl(food.image_url)}
                      alt={food.name}
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute top-2.5 left-2.5 bg-white px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 shadow ${
                        food.is_veg ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${food.is_veg ? 'bg-emerald-600' : 'bg-rose-600'}`}
                      />
                      {food.is_veg ? 'VEG' : 'NON-VEG'}
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 bg-navy-900/85 text-white text-xs font-bold px-2.5 py-1 rounded-lg">
                      {formatCurrency(food.price)}
                    </span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-navy-900 leading-snug">{food.name}</h3>
                        <Link
                          to={`/restaurant/${food.restaurant_id}`}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          {food.restaurant_name}
                        </Link>
                      </div>
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> {food.rating}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{food.description}</p>
                    <div className="mt-auto pt-3 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-400">
                        {food.is_available ? `${food.quantity} left` : 'Out of stock'}
                      </span>
                      <button
                        disabled={!food.is_available}
                        onClick={() => handleAddToCart(food)}
                        className="inline-flex items-center gap-1 bg-brand-500 hover:bg-brand-600 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Single-restaurant cart conflict modal */}
      {conflictModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/60 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-lg text-navy-900">Replace cart items?</h3>
            <p className="text-sm text-slate-600">
              Your cart currently contains items from <strong>{conflictModal.current}</strong>. Do you want to clear it and add items from <strong>{conflictModal.next}</strong>?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConflictModal(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Keep Current
              </button>
              <button
                onClick={async () => {
                  await handleAddToCart(conflictModal.food, true)
                  setDrawerOpen(true)
                }}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-brand-500 hover:bg-brand-600 text-white"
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
