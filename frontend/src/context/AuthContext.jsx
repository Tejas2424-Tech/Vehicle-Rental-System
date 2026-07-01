import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authAPI, userAPI } from '@/services/api'
import toast from 'react-hot-toast'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      setLoading(false)
      return
    }
    try {
      const response = await userAPI.getMe()
      setUser(response.data.data)
      setIsAuthenticated(true)
    } catch {
      clearAuth()
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUser()
  }, [loadUser])

  const login = async (email, password) => {
    const response = await authAPI.login({ email, password })
    const { user: userData, tokens } = response.data.data
    localStorage.setItem('access_token', tokens.access)
    localStorage.setItem('refresh_token', tokens.refresh)
    setUser(userData)
    setIsAuthenticated(true)
    return userData
  }

  const register = async (data) => {
    const response = await authAPI.register(data)
    const { user: userData, tokens } = response.data.data
    localStorage.setItem('access_token', tokens.access)
    localStorage.setItem('refresh_token', tokens.refresh)
    setUser(userData)
    setIsAuthenticated(true)
    return userData
  }

  const googleLogin = async (token, role = 'customer') => {
    const response = await authAPI.googleAuth({ token, role })
    const { user: userData, tokens } = response.data.data
    localStorage.setItem('access_token', tokens.access)
    localStorage.setItem('refresh_token', tokens.refresh)
    setUser(userData)
    setIsAuthenticated(true)
    return userData
  }

  const logout = async () => {
    try {
      await authAPI.logout({ refresh: localStorage.getItem('refresh_token') })
    } catch {}
    clearAuth()
    setUser(null)
    setIsAuthenticated(false)
  }

  const clearAuth = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
  }

  const updateUser = (updates) => {
    setUser((prev) => ({ ...prev, ...updates }))
  }

  const value = {
    user,
    loading,
    isAuthenticated,
    login,
    register,
    googleLogin,
    logout,
    updateUser,
    loadUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
