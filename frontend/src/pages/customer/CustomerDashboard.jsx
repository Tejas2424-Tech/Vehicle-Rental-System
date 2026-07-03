import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Truck, Calendar, CheckCircle, DollarSign, ArrowRight,
  Clock, MapPin, TrendingUp
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { bookingAPI } from '@/services/api'
import { useAuth } from '@/context/AuthContext'
import { BOOKING_STATUS } from '@/constants'
import NearbyRentalsMap from '@/components/customer/NearbyRentalsMap'

function StatCard({ title, value, icon: Icon, color, subtitle }) {
  const colorMap = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    orange: 'bg-orange-50 text-orange-600',
    purple: 'bg-purple-50 text-purple-600',
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="stat-card"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="text-2xl font-heading font-bold text-gray-900 mt-1">{value}</p>
          {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
        </div>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorMap[color]}`}>
          <Icon size={22} />
        </div>
      </div>
    </motion.div>
  )
}

function BookingStatusBadge({ status }) {
  const { t } = useTranslation()
  const config = Object.values(BOOKING_STATUS).find(s => s.value === status)
  const colors = {
    yellow: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    purple: 'bg-purple-50 text-purple-700 border-purple-200',
    green: 'bg-green-50 text-green-700 border-green-200',
    gray: 'bg-gray-50 text-gray-700 border-gray-200',
    red: 'bg-red-50 text-red-700 border-red-200',
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${colors[config?.color || 'gray']}`}>
      {t(`status.${status}`, { defaultValue: config?.label || status })}
    </span>
  )
}

export default function CustomerDashboard() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { data, isLoading } = useQuery({
    queryKey: ['customer-dashboard'],
    queryFn: bookingAPI.customerDashboard,
  })
  const dashboard = data?.data?.data

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 skeleton rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">
            {t('customer.dashboard.greeting', { name: user?.first_name })}
          </h1>
          <p className="text-gray-500 mt-1">{t('customer.dashboard.subtitle')}</p>
        </div>
        <Link to="/vehicles" className="btn-primary text-sm px-5 py-2.5 flex items-center gap-2">
          <Truck size={16} />
          {t('customer.dashboard.rentVehicle')}
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('customer.dashboard.activeRentals')} value={dashboard?.active_rentals || 0} icon={Truck} color="orange" />
        <StatCard title={t('customer.dashboard.upcoming')} value={dashboard?.upcoming_rentals || 0} icon={Calendar} color="blue" />
        <StatCard title={t('customer.dashboard.completed')} value={dashboard?.completed_rentals || 0} icon={CheckCircle} color="green" />
        <StatCard
          title={t('customer.dashboard.totalSpent')}
          value={`₹${(dashboard?.total_spending || 0).toLocaleString('en-IN')}`}
          icon={DollarSign}
          color="purple"
        />
      </div>

      {/* Nearby rentals map */}
      <NearbyRentalsMap />

      {/* Recent bookings */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-heading font-semibold text-gray-900">{t('customer.dashboard.recentBookings')}</h2>
          <Link to="/bookings" className="text-orange-500 text-sm font-medium hover:text-orange-600 flex items-center gap-1">
            {t('customer.dashboard.viewAll')} <ArrowRight size={14} />
          </Link>
        </div>

        {dashboard?.recent_bookings?.length === 0 ? (
          <div className="py-16 text-center">
            <div className="text-5xl mb-4">🚛</div>
            <h3 className="font-medium text-gray-900 mb-2">{t('customer.dashboard.noBookings')}</h3>
            <p className="text-gray-500 text-sm mb-6">{t('customer.dashboard.noBookingsDesc')}</p>
            <Link to="/vehicles" className="btn-primary text-sm px-6 py-2.5">{t('customer.dashboard.browseVehicles')}</Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {dashboard?.recent_bookings?.map((booking, i) => (
              <motion.div
                key={booking.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="px-6 py-4 flex items-center gap-4 hover:bg-gray-50 transition-colors"
              >
                <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Truck size={18} className="text-orange-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 text-sm truncate">
                    {booking.vehicle_detail?.name}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    #{booking.booking_number} · {t('customer.dashboard.days', { count: booking.total_days })}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <BookingStatusBadge status={booking.status} />
                  <p className="text-sm font-semibold text-gray-900 mt-1">
                    ₹{Number(booking.total_amount).toLocaleString('en-IN')}
                  </p>
                </div>
                <Link to={`/booking/${booking.id}`} className="text-gray-300 hover:text-orange-500 transition-colors">
                  <ArrowRight size={16} />
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Quick actions */}
      <div className="grid sm:grid-cols-3 gap-4">
        {[
          { title: t('customer.dashboard.actions.bookTitle'), desc: t('customer.dashboard.actions.bookDesc'), href: '/vehicles', icon: '🚛', color: 'orange' },
          { title: t('customer.dashboard.actions.trackTitle'), desc: t('customer.dashboard.actions.trackDesc'), href: '/bookings', icon: '📍', color: 'blue' },
          { title: t('customer.dashboard.actions.aiTitle'), desc: t('customer.dashboard.actions.aiDesc'), href: '/vehicles', icon: '🤖', color: 'purple' },
        ].map((action) => (
          <Link key={action.title} to={action.href}
            className="bg-white rounded-2xl p-5 border border-gray-100 card-hover flex items-start gap-4">
            <div className="text-2xl">{action.icon}</div>
            <div>
              <h3 className="font-semibold text-gray-900 text-sm">{action.title}</h3>
              <p className="text-xs text-gray-500 mt-0.5">{action.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
