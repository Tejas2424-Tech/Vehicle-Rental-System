import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MapPin, Star, DollarSign, Truck, CheckCircle, Clock, AlertCircle, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { driverAPI } from '@/services/api'

export default function DriverDashboard() {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: ['driver-dashboard'],
    queryFn: driverAPI.getDashboard,
  })
  const dashboard = data?.data?.data

  if (isLoading) return <div className="space-y-4">{Array.from({length:4}).map((_,i)=><div key={i} className="h-24 skeleton rounded-2xl"/>)}</div>

  const isApproved = dashboard?.verification_status === 'approved'

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-heading font-bold text-gray-900">{t('driver.dashboard.title')}</h1>
        {!isApproved && (
          <Link to="/driver/verification"
            className="mt-3 p-4 bg-yellow-50 border border-yellow-200 rounded-xl flex items-start gap-3 hover:bg-yellow-100 transition-colors">
            <AlertCircle size={18} className="text-yellow-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-yellow-800">{t('driver.dashboard.verificationPending')}</p>
              <p className="text-xs text-yellow-600 mt-0.5">
                {dashboard?.verification_status === 'rejected'
                  ? t('driver.dashboard.rejected')
                  : dashboard?.verification_status === 'under_review'
                  ? t('driver.dashboard.underReview')
                  : t('driver.dashboard.completeVerification')}
              </p>
            </div>
            <ChevronRight size={16} className="text-yellow-600 flex-shrink-0 mt-0.5" />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: t('driver.dashboard.totalTrips'), value: dashboard?.total_trips || 0, icon: Truck, color: 'bg-blue-50 text-blue-600' },
          { title: t('driver.dashboard.assignedTrips'), value: dashboard?.assigned_trips || 0, icon: Clock, color: 'bg-yellow-50 text-yellow-600' },
          { title: t('driver.dashboard.completed'), value: dashboard?.completed_trips || 0, icon: CheckCircle, color: 'bg-green-50 text-green-600' },
          { title: t('driver.dashboard.totalEarnings'), value: `₹${(dashboard?.total_earnings || 0).toLocaleString('en-IN')}`, icon: DollarSign, color: 'bg-orange-50 text-orange-600' },
        ].map((stat) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{stat.title}</p>
                <p className="text-xl font-bold text-gray-900 mt-1">{stat.value}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.color}`}>
                <stat.icon size={20} />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Current trips */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-heading font-semibold text-gray-900">{t('driver.dashboard.activeTrips')}</h2>
          <Link to="/driver/trips" className="text-orange-500 text-sm font-medium hover:text-orange-600">{t('driver.dashboard.viewAll')}</Link>
        </div>
        {!dashboard?.recent_trips?.length ? (
          <div className="py-12 text-center text-gray-400 text-sm">
            <div className="text-3xl mb-2">🚗</div>
            {t('driver.dashboard.noActiveTrips')}
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {dashboard.recent_trips.map((trip) => (
              <div key={trip.id} className="px-6 py-4 flex items-center gap-4">
                <div className="w-9 h-9 bg-orange-100 rounded-xl flex items-center justify-center">
                  <Truck size={16} className="text-orange-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">{trip.vehicle_name}</p>
                  <p className="text-xs text-gray-500">{trip.booking_number} · {trip.pickup_address?.slice(0, 30)}...</p>
                </div>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                  trip.status === 'assigned' ? 'bg-yellow-50 text-yellow-700' :
                  trip.status === 'in_transit' ? 'bg-blue-50 text-blue-700' :
                  'bg-gray-50 text-gray-600'
                }`}>{t(`status.${trip.status}`, { defaultValue: trip.status.replace('_', ' ') })}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rating */}
      <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-orange-100 text-sm">{t('driver.dashboard.yourRating')}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-3xl font-bold">{dashboard?.rating || '0.0'}</span>
              <div className="flex gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} size={16} className={i < Math.round(dashboard?.rating || 0) ? 'fill-white text-white' : 'text-orange-300'} />
                ))}
              </div>
            </div>
          </div>
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center">
            <Star size={32} className="text-white" />
          </div>
        </div>
      </div>
    </div>
  )
}
