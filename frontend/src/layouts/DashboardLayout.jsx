import { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Truck, BookOpen, CreditCard, MapPin,
  Bell, User, LogOut, Menu, X, ChevronRight, Settings,
  Users, BarChart3, TrendingUp, Car, AlertCircle, Star,
  ShieldCheck, IdCard, IndianRupee
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { notificationAPI } from '@/services/api'
import LanguageSelector from '@/components/common/LanguageSelector'
import toast from 'react-hot-toast'

const navItems = {
  customer: [
    { path: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
    { path: '/vehicles', labelKey: 'nav.findVehicles', icon: Truck },
    { path: '/bookings', labelKey: 'nav.myBookings', icon: BookOpen },
  ],
  fleet_owner: [
    { path: '/fleet-owner/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
    { path: '/fleet-owner/vehicles', labelKey: 'nav.myVehicles', icon: Truck },
    { path: '/fleet-owner/drivers', labelKey: 'nav.drivers', icon: Users },
    { path: '/fleet-owner/bookings', labelKey: 'nav.bookings', icon: BookOpen },
  ],
  driver: [
    { path: '/driver/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
    { path: '/driver/trips', labelKey: 'nav.myTrips', icon: MapPin },
    { path: '/driver/verification', labelKey: 'nav.verification', icon: ShieldCheck },
  ],
  admin: [
    { path: '/admin/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
    { path: '/admin/users', labelKey: 'nav.users', icon: Users },
    { path: '/admin/vehicles', labelKey: 'nav.vehicles', icon: Truck },
    { path: '/admin/pricing', labelKey: 'nav.pricing', icon: IndianRupee },
    { path: '/admin/driver-verification', labelKey: 'nav.driverVerification', icon: IdCard },
    { path: '/admin/bookings', labelKey: 'nav.bookings', icon: BookOpen },
  ],
  super_admin: [
    { path: '/admin/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
    { path: '/admin/users', labelKey: 'nav.users', icon: Users },
    { path: '/admin/vehicles', labelKey: 'nav.vehicles', icon: Truck },
    { path: '/admin/pricing', labelKey: 'nav.pricing', icon: IndianRupee },
    { path: '/admin/driver-verification', labelKey: 'nav.driverVerification', icon: IdCard },
    { path: '/admin/bookings', labelKey: 'nav.bookings', icon: BookOpen },
  ],
}

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationAPI.list({ is_read: false }),
    refetchInterval: 30000,
  })
  const unreadCount = notifData?.data?.data?.unread_count || 0

  const items = navItems[user?.role] || navItems.customer

  const handleLogout = async () => {
    await logout()
    toast.success('Logged out successfully')
    navigate('/')
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-gray-100">
        <div className="w-9 h-9 bg-orange-500 rounded-xl flex items-center justify-center">
          <Truck className="w-5 h-5 text-white" />
        </div>
        <div>
          <span className="font-heading font-bold text-lg text-gray-900">Fleetora</span>
          <p className="text-xs text-gray-500 capitalize">{user?.role?.replace('_', ' ')}</p>
        </div>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-orange-50 text-orange-600 shadow-sm'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <item.icon className={`w-4.5 h-4.5 ${isActive ? 'text-orange-500' : ''}`} size={18} />
                {t(item.labelKey)}
                {isActive && <ChevronRight className="ml-auto text-orange-400" size={14} />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User section */}
      <div className="px-3 py-4 border-t border-gray-100">
        <div className="flex items-center gap-3 px-3 py-2 mb-2">
          <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
            <span className="text-sm font-semibold text-orange-600">
              {user?.first_name?.[0]?.toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{user?.first_name} {user?.last_name}</p>
            <p className="text-xs text-gray-500 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition-colors"
        >
          <LogOut size={18} />
          {t('common.logout')}
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 flex-shrink-0 bg-white border-r border-gray-100 flex-col">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/50 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 25 }}
              className="fixed left-0 top-0 bottom-0 z-50 w-72 bg-white shadow-2xl lg:hidden flex flex-col"
            >
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-100 px-4 py-3 flex items-center justify-between flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100"
          >
            <Menu size={20} />
          </button>
          <div className="hidden lg:block">
            <h1 className="text-sm font-medium text-gray-500">
              {t('common.welcomeBack')}, <span className="text-gray-900 font-semibold">{user?.first_name}</span>
            </h1>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <LanguageSelector />
            <button
              onClick={() => navigate('/notifications')}
              className="relative p-2 rounded-lg text-gray-500 hover:bg-gray-100"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 md:p-6 lg:p-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
