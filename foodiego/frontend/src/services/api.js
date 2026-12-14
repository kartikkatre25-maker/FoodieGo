import axios from 'axios'

const api = axios.create({
  baseURL: '${import.meta.env.VITE_API_URL}/api',
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('foodiego_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const formatCurrency = (val) => {
  const num = Number(val || 0)
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

export const getImageUrl = (url) => {
  if (!url) return '/uploads/food_default.jpg'
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  return url.startsWith('/') ? url : `/${url}`
}

export const STATUS_LABELS = {
  placed: 'Order Placed',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready_for_pickup: 'Ready for Pickup',
  assigned: 'Partner Assigned',
  picked_up: 'Picked Up',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
}

export const STATUS_COLORS = {
  placed: 'bg-amber-100 text-amber-800 border-amber-200',
  accepted: 'bg-blue-100 text-blue-800 border-blue-200',
  preparing: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  ready_for_pickup: 'bg-purple-100 text-purple-800 border-purple-200',
  assigned: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  picked_up: 'bg-sky-100 text-sky-800 border-sky-200',
  out_for_delivery: 'bg-orange-100 text-orange-800 border-orange-200',
  delivered: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  cancelled: 'bg-rose-100 text-rose-800 border-rose-200',
  rejected: 'bg-red-100 text-red-800 border-red-200',
}

export default api
