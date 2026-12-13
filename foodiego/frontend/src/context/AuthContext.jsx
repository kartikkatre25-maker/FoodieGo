import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('foodiego_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [token, setToken] = useState(() => localStorage.getItem('foodiego_token'))
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('foodiego_token')))

  const persistSession = (newToken, newUser) => {
    setToken(newToken)
    setUser(newUser)
    if (newToken) {
      localStorage.setItem('foodiego_token', newToken)
      localStorage.setItem('foodiego_user', JSON.stringify(newUser))
    } else {
      localStorage.removeItem('foodiego_token')
      localStorage.removeItem('foodiego_user')
    }
  }

  const refreshMe = useCallback(async () => {
    if (!localStorage.getItem('foodiego_token')) {
      setLoading(false)
      return
    }
    try {
      const { data } = await api.get('/auth/me')
      setUser(data.user)
      localStorage.setItem('foodiego_user', JSON.stringify(data.user))
    } catch {
      persistSession(null, null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshMe()
  }, [refreshMe])

  const login = async (email, password, role) => {
    const { data } = await api.post('/auth/login', { email, password, role })
    persistSession(data.token, data.user)
    return data.user
  }

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload)
    persistSession(data.token, data.user)
    return data.user
  }

  const logout = () => {
    persistSession(null, null)
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
