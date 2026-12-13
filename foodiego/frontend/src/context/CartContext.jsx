import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../services/api'
import { useAuth } from './AuthContext'

const CartContext = createContext(null)

const EMPTY_CART = {
  id: null,
  restaurant_id: null,
  restaurant_name: null,
  items: [],
  item_count: 0,
  subtotal: 0,
  delivery_charge: 0,
  tax_amount: 0,
  discount_amount: 0,
  total_amount: 0,
  coupon_code: null,
  coupon_error: null,
}

export function CartProvider({ children }) {
  const { user, token } = useAuth()
  const [cart, setCart] = useState(EMPTY_CART)
  const [couponCode, setCouponCode] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)

  const fetchCart = useCallback(async (overrideCoupon) => {
    if (!token || user?.role !== 'customer') {
      setCart(EMPTY_CART)
      return
    }
    try {
      const code = overrideCoupon !== undefined ? overrideCoupon : couponCode
      const params = code ? { coupon_code: code } : {}
      const { data } = await api.get('/customer/cart', { params })
      setCart(data.cart)
    } catch {
      // ignore
    }
  }, [token, user?.role, couponCode])

  useEffect(() => {
    fetchCart()
  }, [fetchCart])

  const addItem = async (food_item_id, quantity = 1, replace_cart = false) => {
    const { data } = await api.post('/customer/cart/items', {
      food_item_id,
      quantity,
      replace_cart,
    })
    setCart(data.cart)
    return data
  }

  const updateItemQty = async (item_id, quantity) => {
    const { data } = await api.put(`/customer/cart/items/${item_id}`, { quantity })
    setCart(data.cart)
    if (couponCode) {
      await fetchCart(couponCode)
    }
  }

  const removeItem = async (item_id) => {
    const { data } = await api.delete(`/customer/cart/items/${item_id}`)
    setCart(data.cart)
  }

  const clearCart = async () => {
    const { data } = await api.delete('/customer/cart')
    setCouponCode('')
    setCart(data.cart)
  }

  const applyCoupon = async (code) => {
    const { data } = await api.post('/customer/coupons/apply', { code })
    setCouponCode(data.cart.coupon_code || '')
    setCart(data.cart)
    return data
  }

  const removeCoupon = async () => {
    setCouponCode('')
    await fetchCart('')
  }

  return (
    <CartContext.Provider
      value={{
        cart,
        couponCode,
        drawerOpen,
        setDrawerOpen,
        fetchCart,
        addItem,
        updateItemQty,
        removeItem,
        clearCart,
        applyCoupon,
        removeCoupon,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)
