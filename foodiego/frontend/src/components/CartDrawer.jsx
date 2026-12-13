import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, Plus, Minus, Trash2, Tag, MapPin, CreditCard, Banknote, ShoppingBag } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useToast } from './Toast'
import api, { formatCurrency, getImageUrl } from '../services/api'

export default function CartDrawer() {
  const {
    cart,
    couponCode,
    drawerOpen,
    setDrawerOpen,
    updateItemQty,
    removeItem,
    clearCart,
    applyCoupon,
    removeCoupon,
    fetchCart,
  } = useCart()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [couponInput, setCouponInput] = useState('')
  const [addresses, setAddresses] = useState([])
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [customAddress, setCustomAddress] = useState('')
  const [instructions, setInstructions] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [upiId, setUpiId] = useState('foodie@upi')
  const [placing, setPlacing] = useState(false)
  const [step, setStep] = useState('cart') // cart | checkout
  const [availableCoupons, setAvailableCoupons] = useState([])

  useEffect(() => {
    if (drawerOpen) {
      api.get('/customer/addresses').then(({ data }) => {
        setAddresses(data.addresses || [])
        const def = (data.addresses || []).find((a) => a.is_default) || data.addresses?.[0]
        if (def) setSelectedAddressId(String(def.id))
      }).catch(() => {})
      api.get('/coupons/active').then(({ data }) => {
        setAvailableCoupons(data.coupons || [])
      }).catch(() => {})
    } else {
      setStep('cart')
    }
  }, [drawerOpen])

  if (!drawerOpen) return null

  const handleApplyCoupon = async (codeOverride) => {
    const code = (codeOverride || couponInput).trim()
    if (!code) return
    try {
      await applyCoupon(code)
      setCouponInput('')
      toast(`Coupon ${code.toUpperCase()} applied!`)
    } catch (err) {
      toast(err.response?.data?.error || 'Could not apply coupon', 'error')
    }
  }

  const handlePlaceOrder = async () => {
    if (!selectedAddressId && !customAddress.trim()) {
      toast('Please select or enter a delivery address', 'error')
      return
    }
    setPlacing(true)
    try {
      const payload = {
        address_id: selectedAddressId ? Number(selectedAddressId) : null,
        delivery_address: customAddress.trim(),
        delivery_instructions: instructions.trim(),
        coupon_code: cart.coupon_code || couponCode || null,
        payment_method: paymentMethod,
        upi_id: paymentMethod === 'upi' ? upiId.trim() : null,
      }
      const { data } = await api.post('/customer/orders', payload)
      toast(`Order ${data.order.order_number} placed successfully!`)
      await fetchCart('')
      setDrawerOpen(false)
      setInstructions('')
      navigate('/customer/dashboard')
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to place order', 'error')
    } finally {
      setPlacing(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-navy-900/50 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
      <aside className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10 animate-slide-in">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-lg text-navy-900">
              {step === 'cart' ? 'Your Cart' : 'Checkout'}
            </h2>
            {cart.restaurant_name && (
              <p className="text-xs text-slate-500">From {cart.restaurant_name}</p>
            )}
          </div>
          <button
            onClick={() => setDrawerOpen(false)}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {cart.items.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-full bg-brand-50 flex items-center justify-center mx-auto mb-3">
                <ShoppingBag className="w-8 h-8 text-brand-500" />
              </div>
              <h3 className="font-bold text-navy-900">Your cart is empty</h3>
              <p className="text-sm text-slate-500 mt-1">Add delicious dishes from a local restaurant.</p>
            </div>
          ) : step === 'cart' ? (
            <>
              <div className="space-y-3">
                {cart.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 p-3 rounded-2xl border border-slate-100 bg-slate-50/70">
                    <img
                      src={getImageUrl(item.food_item?.image_url)}
                      alt={item.food_item?.name}
                      className="w-16 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            item.food_item?.is_veg ? 'bg-emerald-600' : 'bg-rose-600'
                          }`}
                        />
                        <p className="text-sm font-semibold text-navy-900 truncate">
                          {item.food_item?.name}
                        </p>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{formatCurrency(item.unit_price)} each</p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden">
                          <button
                            onClick={() => updateItemQty(item.id, item.quantity - 1)}
                            className="p-1.5 hover:bg-slate-100 text-navy-700"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                          <button
                            onClick={() => updateItemQty(item.id, item.quantity + 1)}
                            className="p-1.5 hover:bg-slate-100 text-brand-600"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-navy-900">{formatCurrency(item.subtotal)}</span>
                          <button
                            onClick={() => removeItem(item.id)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={clearCart}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Clear cart
              </button>

              {/* Coupon box */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2.5">
                <p className="text-xs font-bold text-navy-900 flex items-center gap-1.5 uppercase tracking-wide">
                  <Tag className="w-3.5 h-3.5 text-brand-500" /> Apply Coupon
                </p>
                {cart.coupon_code ? (
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl text-xs">
                    <span className="font-bold text-emerald-800">
                      {cart.coupon_code} applied (-{formatCurrency(cart.discount_amount)})
                    </span>
                    <button onClick={removeCoupon} className="text-rose-600 font-semibold hover:underline">
                      Remove
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex gap-2">
                      <input
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Enter code (e.g. WELCOME50)"
                        className="flex-1 text-sm border border-slate-200 rounded-xl px-3 py-2 uppercase focus:outline-none focus:ring-2 focus:ring-brand-400"
                      />
                      <button
                        onClick={() => handleApplyCoupon()}
                        className="bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold px-4 rounded-xl"
                      >
                        Apply
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {availableCoupons.slice(0, 4).map((c) => (
                        <button
                          key={c.id}
                          onClick={() => handleApplyCoupon(c.code)}
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100"
                        >
                          {c.code}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Bill details */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Item Subtotal</span>
                  <span>{formatCurrency(cart.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Fee</span>
                  <span className={cart.delivery_charge === 0 ? 'text-emerald-600 font-semibold' : ''}>
                    {cart.delivery_charge === 0 ? 'FREE' : formatCurrency(cart.delivery_charge)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Taxes & GST (5%)</span>
                  <span>{formatCurrency(cart.tax_amount)}</span>
                </div>
                {cart.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-medium">
                    <span>Coupon Discount</span>
                    <span>-{formatCurrency(cart.discount_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-extrabold text-navy-900 pt-2 border-t border-slate-200 text-base">
                  <span>To Pay</span>
                  <span>{formatCurrency(cart.total_amount)}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <button onClick={() => setStep('cart')} className="text-xs font-semibold text-brand-600 hover:underline">
                ← Back to cart
              </button>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wide text-navy-900 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-brand-500" /> Delivery Address
                </label>
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                      selectedAddressId === String(addr.id)
                        ? 'border-brand-500 bg-brand-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="addr"
                      checked={selectedAddressId === String(addr.id)}
                      onChange={() => setSelectedAddressId(String(addr.id))}
                      className="mt-1 accent-brand-500"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-navy-900">{addr.label}</p>
                      <p className="text-slate-600 mt-0.5">{addr.full_address}</p>
                    </div>
                  </label>
                ))}
                <textarea
                  value={customAddress}
                  onChange={(e) => {
                    setCustomAddress(e.target.value)
                    if (e.target.value.trim()) setSelectedAddressId('')
                  }}
                  placeholder="Or enter a new delivery address..."
                  rows={2}
                  className="w-full text-xs border border-slate-200 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-brand-400"
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wide text-navy-900">
                  Delivery Instructions
                </label>
                <input
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="e.g., Leave at door, don't ring bell"
                  className="mt-1 w-full text-sm border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-400"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wide text-navy-900">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-xs font-bold transition ${
                      paymentMethod === 'cod'
                        ? 'border-brand-500 bg-brand-50 text-brand-700'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Banknote className="w-4 h-4" /> Cash on Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-xs font-bold transition ${
                      paymentMethod === 'upi'
                        ? 'border-brand-500 bg-brand-50 text-brand-700'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" /> Simulated UPI
                  </button>
                </div>
                {paymentMethod === 'upi' && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <label className="text-[11px] font-semibold text-slate-600">Enter UPI ID (simulated local payment)</label>
                    <input
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@upi"
                      className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white"
                    />
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-navy-900 text-white flex justify-between items-center text-sm font-bold">
                <span>Total Payable</span>
                <span>{formatCurrency(cart.total_amount)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer button */}
        {cart.items.length > 0 && (
          <div className="p-4 border-t border-slate-200 bg-white">
            {step === 'cart' ? (
              <button
                onClick={() => setStep('checkout')}
                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-bold py-3.5 rounded-xl shadow-md transition"
              >
                Proceed to Checkout • {formatCurrency(cart.total_amount)}
              </button>
            ) : (
              <button
                onClick={handlePlaceOrder}
                disabled={placing}
                className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl shadow-md transition"
              >
                {placing ? 'Placing Order...' : `Place Order • ${formatCurrency(cart.total_amount)}`}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  )
}
