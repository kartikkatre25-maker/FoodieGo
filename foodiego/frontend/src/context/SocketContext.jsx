import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'
import api from '../services/api'

const SocketContext = createContext(null)

export function SocketProvider({ children }) {
  const { token, user } = useAuth()
  const [socket, setSocket] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)

  const fetchNotifications = useCallback(async () => {
    if (!token) {
      setNotifications([])
      setUnreadCount(0)
      return
    }
    try {
      const { data } = await api.get('/auth/notifications')
      setNotifications(data.notifications || [])
      setUnreadCount(data.unread_count || 0)
    } catch {
      // ignore silently
    }
  }, [token])

  const markAllRead = async () => {
    try {
      await api.post('/auth/notifications/read-all')
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
      setUnreadCount(0)
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    fetchNotifications()
  }, [fetchNotifications])

  useEffect(() => {
    if (!token) {
      setSocket(null)
      return
    }
    const s = io(window.location.origin, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    })

    s.on('connect', () => {
      s.emit('join_role_room', { token })
    })

    s.on('notification', (notif) => {
      setNotifications((prev) => [notif, ...prev].slice(0, 40))
      setUnreadCount((c) => c + 1)
    })

    setSocket(s)
    return () => {
      s.disconnect()
    }
  }, [token, user?.id])

  return (
    <SocketContext.Provider
      value={{ socket, notifications, unreadCount, markAllRead, refreshNotifications: fetchNotifications }}
    >
      {children}
    </SocketContext.Provider>
  )
}

export const useSocket = () => useContext(SocketContext)
