import axios from 'axios'
import { API_BASE_URL } from '@/constants'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
})

// Request interceptor — attach JWT
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    // For file uploads, drop the default JSON content-type so the browser sets
    // multipart/form-data with the correct boundary (otherwise axios serializes
    // the FormData to JSON and the file binaries are lost).
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type']
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor — handle token refresh
let isRefreshing = false
let failedQueue = []

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error)
    else prom.resolve(token)
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`
          return api(originalRequest)
        }).catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      const refreshToken = localStorage.getItem('refresh_token')
      if (!refreshToken) {
        isRefreshing = false
        clearAuth()
        window.location.href = '/login'
        return Promise.reject(error)
      }

      try {
        const response = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
          refresh: refreshToken,
        })
        const { access, refresh } = response.data.data
        localStorage.setItem('access_token', access)
        if (refresh) localStorage.setItem('refresh_token', refresh)
        api.defaults.headers.common.Authorization = `Bearer ${access}`
        processQueue(null, access)
        originalRequest.headers.Authorization = `Bearer ${access}`
        return api(originalRequest)
      } catch (refreshError) {
        processQueue(refreshError, null)
        clearAuth()
        window.location.href = '/login'
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

function clearAuth() {
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
  localStorage.removeItem('user')
}

export default api

// Auth endpoints
export const authAPI = {
  register: (data) => api.post('/auth/register/', data),
  login: (data) => api.post('/auth/login/', data),
  logout: (data) => api.post('/auth/logout/', data),
  googleAuth: (data) => api.post('/auth/google/', data),
  refreshToken: (data) => api.post('/auth/token/refresh/', data),
  verifyEmail: (data) => api.post('/auth/verify-email/', data),
  forgotPassword: (data) => api.post('/auth/forgot-password/', data),
  resetPassword: (data) => api.post('/auth/reset-password/', data),
  changePassword: (data) => api.post('/auth/change-password/', data),
}

// User endpoints
export const userAPI = {
  getMe: () => api.get('/users/me/'),
  updateMe: (data) => api.patch('/users/me/', data),
  getCustomerProfile: () => api.get('/users/me/customer-profile/'),
  updateCustomerProfile: (data) => api.patch('/users/me/customer-profile/', data),
  getFleetOwnerProfile: () => api.get('/users/me/fleet-owner-profile/'),
  updateFleetOwnerProfile: (data) => api.patch('/users/me/fleet-owner-profile/', data),
  // Admin
  listUsers: (params) => api.get('/users/admin/', { params }),
  getUser: (id) => api.get(`/users/admin/${id}/`),
  updateUser: (id, data) => api.patch(`/users/admin/${id}/`, data),
  toggleUserActive: (id) => api.post(`/users/admin/${id}/toggle-active/`),
  approveFleetOwner: (id, data) => api.post(`/users/admin/fleet-owner/${id}/approve/`, data),
}

// Vehicle endpoints
export const vehicleAPI = {
  list: (params) => api.get('/vehicles/', { params }),
  featured: () => api.get('/vehicles/featured/'),
  get: (id) => api.get(`/vehicles/${id}/`),
  calculatePrice: (data) => api.post('/vehicles/price/calculate/', data),
  // Owner
  myList: (params) => api.get('/vehicles/my/', { params }),
  getMine: (id) => api.get(`/vehicles/my/${id}/`),
  create: (data) => api.post('/vehicles/my/create/', data),
  update: (id, data) => api.patch(`/vehicles/my/${id}/`, data),
  delete: (id) => api.delete(`/vehicles/my/${id}/`),
  deactivate: (id) => api.delete(`/vehicles/my/${id}/`),
  permanentDelete: (id) => api.delete(`/vehicles/my/${id}/`, { params: { permanent: true } }),
  reactivate: (id) => api.post(`/vehicles/my/${id}/reactivate/`),
  uploadImages: (vehicleId, data) => api.post(`/vehicles/my/${vehicleId}/images/`, data),
  deleteImage: (vehicleId, imageId) => api.delete(`/vehicles/my/${vehicleId}/images/${imageId}/`),
  uploadDocument: (vehicleId, data) => api.post(`/vehicles/my/${vehicleId}/documents/`, data),
  getAvailability: (vehicleId) => api.get(`/vehicles/my/${vehicleId}/availability/`),
  blockDates: (vehicleId, data) => api.post(`/vehicles/my/${vehicleId}/availability/`, data),
  // Admin
    adminList: (params) => api.get('/vehicles/admin/', { params }),
    adminCreate: (data) => api.post('/vehicles/admin/create/', data),
    adminUpdate: (id, data) => api.patch(`/vehicles/admin/${id}/`, data),
    adminDelete: (id) => api.delete(`/vehicles/admin/${id}/`),
    adminApprove: (id, data) => api.post(`/vehicles/admin/${id}/approve/`, data),
}

// Booking endpoints
export const bookingAPI = {
  list: (params) => api.get('/bookings/', { params }),
  customerList: (params) => api.get('/bookings/', { params }),
  create: (data) => api.post('/bookings/create/', data),
  get: (id) => api.get(`/bookings/${id}/`),
  cancel: (id, data) => api.post(`/bookings/${id}/cancel/`, data),
  customerDashboard: () => api.get('/bookings/dashboard/customer/'),
  fleetOwnerDashboard: () => api.get('/bookings/dashboard/fleet-owner/'),
  // Owner
  ownerList: (params) => api.get('/bookings/owner/', { params }),
  approveBooking: (id, data) => api.post(`/bookings/owner/${id}/approve/`, data),
  assignDriver: (id, data) => api.post(`/bookings/owner/${id}/assign-driver/`, data),
  // Admin
  adminList: (params) => api.get('/bookings/admin/', { params }),
}

// Payment endpoints
export const paymentAPI = {
  createOrder: (data) => api.post('/payments/create-order/', data),
  verify: (data) => api.post('/payments/verify/', data),
  history: (params) => api.get('/payments/history/', { params }),
  getInvoice: (bookingId) => api.get(`/payments/invoice/${bookingId}/`),
  requestRefund: (bookingId, data) => api.post(`/payments/refund/${bookingId}/`, data),
}

// Notification endpoints
export const notificationAPI = {
  list: (params) => api.get('/notifications/', { params }),
  markRead: (id) => api.post(`/notifications/${id}/mark-read/`),
  markAllRead: () => api.post('/notifications/mark-read/'),
  updateFCMToken: (data) => api.post('/notifications/fcm-token/', data),
}

// Review endpoints
export const reviewAPI = {
  vehicleReviews: (vehicleId, params) => api.get(`/reviews/vehicle/${vehicleId}/`, { params }),
  create: (data) => api.post('/reviews/create/', data),
}

// AI endpoints
export const aiAPI = {
  recommend: (data) => api.post('/ai/recommend/', data),
  chat: (data) => api.post('/ai/chat/', data),
  chatHistory: (sessionKey) => api.get(`/ai/chat/${sessionKey}/history/`),
  pricing: (vehicleId) => api.get(`/ai/pricing/${vehicleId}/`),
  maintenance: (vehicleId) => api.get(`/ai/maintenance/${vehicleId}/`),
}

// Analytics endpoints
export const analyticsAPI = {
  adminDashboard: () => api.get('/analytics/admin/dashboard/'),
  fleetOwnerAnalytics: () => api.get('/analytics/fleet-owner/'),
}

// Driver endpoints
export const driverAPI = {
  getProfile: () => api.get('/drivers/profile/'),
  updateProfile: (data) => api.patch('/drivers/profile/', data),
  getDashboard: () => api.get('/drivers/dashboard/'),
  getTrips: (params) => api.get('/drivers/trips/', { params }),
  updateTripStatus: (id, data) => api.post(`/drivers/trips/${id}/status/`, data),
  // Fleet owner — assignable drivers (own fleet + available independents)
  ownerList: (params) => api.get('/drivers/available/', { params }),
  // Verification documents
  uploadDocument: (formData) => api.post('/drivers/documents/', formData),
  deleteDocument: (docId) => api.delete(`/drivers/documents/${docId}/`),
  submitVerification: () => api.post('/drivers/submit-verification/'),
  // Admin
  adminList: (params) => api.get('/drivers/admin/', { params }),
  adminGet: (id) => api.get(`/drivers/admin/${id}/`),
  adminApprove: (id, data) => api.post(`/drivers/admin/${id}/approve/`, data),
  // Driver Marketplace (fleet owner)
  marketplace: (params) => api.get('/drivers/marketplace/', { params }),
  hireDriver: (id) => api.post(`/drivers/marketplace/${id}/hire/`),
  // Fleet owner driver management
  myDrivers: (params) => api.get('/drivers/my-drivers/', { params }),
  releaseDriver: (id) => api.post(`/drivers/my-drivers/${id}/release/`),
  assignVehicle: (id, data) => api.patch(`/drivers/my-drivers/${id}/assign-vehicle/`, data),
  // Private drivers
  privateList: (params) => api.get('/drivers/private/', { params }),
  privateCreate: (data) => api.post('/drivers/private/', data),
  privateUpdate: (id, data) => api.patch(`/drivers/private/${id}/`, data),
  privateDelete: (id) => api.delete(`/drivers/private/${id}/`),
  // Driver self — availability & employment
  updateAvailability: (data) => api.patch('/drivers/availability/', data),
  getEmployment: () => api.get('/drivers/employment/'),
  // Admin extras
  adminSuspend: (id) => api.post(`/drivers/admin/${id}/suspend/`),
  adminReactivate: (id) => api.post(`/drivers/admin/${id}/reactivate/`),
}

// Dynamic Fleet Pricing endpoints
export const pricingAPI = {
  // Platform GST/commission config (GET any auth user; PATCH admin only)
  getConfig: () => api.get('/vehicles/pricing/config/'),
  updateConfig: (data) => api.patch('/vehicles/pricing/config/', data),
  // Rate-card reference defaults
  getDefaults: () => api.get('/vehicles/pricing/defaults/'),
  updateDefault: (id, data) => api.patch(`/vehicles/pricing/defaults/${id}/`, data),
  // Live cost -> rate -> profit preview (no save)
  preview: (data) => api.post('/vehicles/pricing/preview/', data),
  // Per-vehicle pricing sheet (fleet owner)
  getVehiclePricing: (vehicleId) => api.get(`/vehicles/my/${vehicleId}/pricing/`),
  updateVehiclePricing: (vehicleId, data) => api.patch(`/vehicles/my/${vehicleId}/pricing/`, data),
}

// Tracking endpoints
export const trackingAPI = {
  getSession: (bookingId) => api.get(`/tracking/${bookingId}/`),
  getETA: (bookingId) => api.get(`/tracking/${bookingId}/eta/`),
  startSession: (bookingId) => api.post(`/tracking/${bookingId}/start/`),
}

// Fleet endpoints
export const fleetAPI = {
  list: () => api.get('/fleets/'),
  create: (data) => api.post('/fleets/', data),
  get: (id) => api.get(`/fleets/${id}/`),
  update: (id, data) => api.patch(`/fleets/${id}/`, data),
  delete: (id) => api.delete(`/fleets/${id}/`),
}
