import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from '@/context/AuthContext'

// Layouts
import PublicLayout from '@/layouts/PublicLayout'
import DashboardLayout from '@/layouts/DashboardLayout'

// Public pages
import LandingPage from '@/pages/LandingPage'
import VehicleSearchPage from '@/pages/vehicles/VehicleSearchPage'
import VehicleDetailPage from '@/pages/vehicles/VehicleDetailPage'

// Auth pages
import LoginPage from '@/pages/auth/LoginPage'
import RegisterChooser from '@/pages/auth/RegisterChooser'
import RegisterPage from '@/pages/auth/RegisterPage'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage'
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage'

// Customer pages
import CustomerDashboard from '@/pages/customer/CustomerDashboard'
import CustomerBookings from '@/pages/customer/CustomerBookings'
import BookingDetailPage from '@/pages/customer/BookingDetailPage'
import PaymentPage from '@/pages/customer/PaymentPage'

// Fleet Owner pages
import FleetOwnerDashboard from '@/pages/fleet_owner/FleetOwnerDashboard'
import MyVehicles from '@/pages/fleet_owner/MyVehicles'
import AddVehicle from '@/pages/fleet_owner/AddVehicle'
import EditVehicle from '@/pages/fleet_owner/EditVehicle'
import OwnerBookings from '@/pages/fleet_owner/OwnerBookings'
import FleetDrivers from '@/pages/fleet_owner/FleetDrivers'

// Driver pages
import DriverDashboard from '@/pages/driver/DriverDashboard'
import DriverTrips from '@/pages/driver/DriverTrips'
import DriverVerification from '@/pages/driver/DriverVerification'

// Admin pages
import AdminDashboard from '@/pages/admin/AdminDashboard'
import AdminUsers from '@/pages/admin/AdminUsers'
import AdminVehicles from '@/pages/admin/AdminVehicles'
import AdminAddVehicle from '@/pages/admin/AdminAddVehicle'
import AdminEditVehicle from '@/pages/admin/AdminEditVehicle'
import AdminBookings from '@/pages/admin/AdminBookings'
import AdminDrivers from '@/pages/admin/AdminDrivers'
import AdminPricing from '@/pages/admin/AdminPricing'

// Shared
import TrackingPage from '@/pages/tracking/TrackingPage'
import NotFoundPage from '@/pages/NotFoundPage'
import ChatbotWidget from '@/components/chatbot/ChatbotWidget'

function ProtectedRoute({ children, roles }) {
  const { user, loading, isAuthenticated } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" /></div>
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user?.role)) return <Navigate to="/unauthorized" replace />
  return children
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, user } = useAuth()
  if (isAuthenticated) {
    const redirectMap = {
      customer: '/dashboard',
      business: '/dashboard',
      fleet_owner: '/fleet-owner/dashboard',
      driver: '/driver/dashboard',
      admin: '/admin/dashboard',
      super_admin: '/admin/dashboard',
    }
    return <Navigate to={redirectMap[user?.role] || '/dashboard'} replace />
  }
  return children
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
      </Route>

      {/* Auth routes */}
      <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
      <Route path="/register" element={<PublicOnlyRoute><RegisterChooser /></PublicOnlyRoute>} />
      <Route path="/register/:role" element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Vehicle browsing — any authenticated user (customers book; owners/admins preview listings) */}
      <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
        <Route path="/vehicles" element={<VehicleSearchPage />} />
        <Route path="/vehicles/:id" element={<VehicleDetailPage />} />
      </Route>

      {/* Customer routes (business buyers share these) */}
      <Route element={<ProtectedRoute roles={['customer', 'business']}><DashboardLayout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<CustomerDashboard />} />
        <Route path="/bookings" element={<CustomerBookings />} />
        <Route path="/bookings/:id" element={<Navigate to="/booking/:id" replace />} />
        <Route path="/booking/:id" element={<BookingDetailPage />} />
        <Route path="/booking/:id/payment" element={<PaymentPage />} />
      </Route>

      {/* Fleet Owner routes */}
      <Route element={<ProtectedRoute roles={['fleet_owner']}><DashboardLayout /></ProtectedRoute>}>
        <Route path="/fleet-owner/dashboard" element={<FleetOwnerDashboard />} />
        <Route path="/fleet-owner/vehicles" element={<MyVehicles />} />
        <Route path="/fleet-owner/vehicles/add" element={<AddVehicle />} />
        <Route path="/fleet-owner/vehicles/:id/edit" element={<EditVehicle />} />
        <Route path="/fleet-owner/drivers" element={<FleetDrivers />} />
        <Route path="/fleet-owner/bookings" element={<OwnerBookings />} />
      </Route>

      {/* Driver routes */}
      <Route element={<ProtectedRoute roles={['driver']}><DashboardLayout /></ProtectedRoute>}>
        <Route path="/driver/dashboard" element={<DriverDashboard />} />
        <Route path="/driver/trips" element={<DriverTrips />} />
        <Route path="/driver/verification" element={<DriverVerification />} />
      </Route>

      {/* Admin routes */}
      <Route element={<ProtectedRoute roles={['admin', 'super_admin']}><DashboardLayout /></ProtectedRoute>}>
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/users" element={<AdminUsers />} />
        <Route path="/admin/vehicles" element={<AdminVehicles />} />
        <Route path="/admin/vehicles/add" element={<AdminAddVehicle />} />
        <Route path="/admin/vehicles/:id/edit" element={<AdminEditVehicle />} />
        <Route path="/admin/drivers" element={<AdminDrivers />} />
        <Route path="/admin/driver-verification" element={<AdminDrivers />} />
        <Route path="/admin/pricing" element={<AdminPricing />} />
        <Route path="/admin/bookings" element={<AdminBookings />} />
      </Route>

      {/* Tracking (accessible by relevant parties) */}
      <Route path="/tracking/:bookingId" element={<ProtectedRoute><TrackingPage /></ProtectedRoute>} />

      {/* Unauthorized (role mismatch lands here instead of a raw 404) */}
      <Route path="/unauthorized" element={<NotFoundPage variant="unauthorized" />} />

      {/* 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
        <ChatbotWidget />
      </Router>
    </AuthProvider>
  )
}
