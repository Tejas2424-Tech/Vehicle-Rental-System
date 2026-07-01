import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  DollarSign, Truck, BookOpen, Activity, ArrowRight, Plus,
  TrendingUp, Star, AlertCircle
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { bookingAPI, analyticsAPI } from '@/services/api'
import AssignDriverControl from '@/components/fleet/AssignDriverControl'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar
} from 'recharts'

function StatCard({ title, value, icon: Icon, color, trend }) {
  const colorMap = {
    green: 'bg-green-50 text-green-600',
    blue: 'bg-blue-50 text-blue-600',
    orange: 'bg-orange-50 text-orange-600',
    purple: 'bg-purple-50 text-purple-600',
  }
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="text-2xl font-heading font-bold text-gray-900 mt-1">{value}</p>
          {trend && (
            <p className="text-xs text-green-600 mt-0.5 flex items-center gap-1">
              <TrendingUp size={11} /> {trend}
            </p>
          )}
        </div>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${colorMap[color]}`}>
          <Icon size={22} />
        </div>
      </div>
    </motion.div>
  )
}

export default function FleetOwnerDashboard() {
  const { t } = useTranslation()
  const { data: dashData } = useQuery({
    queryKey: ['fleet-owner-dashboard'],
    queryFn: bookingAPI.fleetOwnerDashboard,
  })
  const { data: analyticsData } = useQuery({
    queryKey: ['fleet-owner-analytics'],
    queryFn: analyticsAPI.fleetOwnerAnalytics,
  })

  const dashboard = dashData?.data?.data
  const analytics = analyticsData?.data?.data

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('fleetOwner.dashboard.title')}</h1>
          <p className="text-gray-500 mt-1">{t('fleetOwner.dashboard.subtitle')}</p>
        </div>
        <Link to="/fleet-owner/vehicles/add" className="btn-primary text-sm px-5 py-2.5 flex items-center gap-2">
          <Plus size={16} />
          {t('fleetOwner.dashboard.addVehicle')}
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t('fleetOwner.dashboard.totalRevenue')}
          value={`₹${(dashboard?.total_revenue || 0).toLocaleString('en-IN')}`}
          icon={DollarSign}
          color="green"
        />
        <StatCard title={t('fleetOwner.dashboard.activeVehicles')} value={`${dashboard?.active_vehicles || 0}/${dashboard?.total_vehicles || 0}`} icon={Truck} color="blue" />
        <StatCard title={t('fleetOwner.dashboard.activeRentals')} value={dashboard?.active_rentals || 0} icon={Activity} color="orange" />
        <StatCard title={t('fleetOwner.dashboard.pendingApprovals')} value={dashboard?.pending_approvals || 0} icon={AlertCircle} color="purple" />
      </div>

      {/* Bookings awaiting driver */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="font-heading font-semibold text-gray-900 flex items-center gap-2">
              {t('fleetOwner.dashboard.awaitingDriver')}
              {dashboard?.awaiting_driver_count > 0 && (
                <span className="text-xs bg-indigo-100 text-indigo-700 rounded-full px-2 py-0.5 font-medium">
                  {dashboard.awaiting_driver_count}
                </span>
              )}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">{t('fleetOwner.dashboard.awaitingDriverDesc')}</p>
          </div>
          <Link to="/fleet-owner/bookings" className="text-orange-500 text-sm font-medium hover:text-orange-600 flex items-center gap-1">
            {t('fleetOwner.dashboard.viewAll')} <ArrowRight size={14} />
          </Link>
        </div>
        {!dashboard?.awaiting_driver?.length ? (
          <div className="py-10 text-center text-gray-400 text-sm">{t('fleetOwner.dashboard.noAwaitingDriver')}</div>
        ) : (
          <div className="divide-y divide-gray-50">
            {dashboard.awaiting_driver.map((b) => (
              <div key={b.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="w-9 h-9 bg-orange-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Truck size={16} className="text-orange-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{b.vehicle_detail?.name}</p>
                  <p className="text-xs text-gray-500">#{b.booking_number} · {b.customer_name}</p>
                </div>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-blue-50 text-blue-700 self-start sm:self-auto">
                  {t(`status.${b.status}`, { defaultValue: b.status })}
                </span>
                <div className="sm:w-56 flex-shrink-0">
                  <AssignDriverControl booking={b} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Monthly Revenue */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <h3 className="font-heading font-semibold text-gray-900 mb-4">{t('fleetOwner.dashboard.monthlyRevenue')}</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={analytics?.monthly_revenue || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v) => [`₹${v.toLocaleString('en-IN')}`, t('fleetOwner.dashboard.revenue')]} />
              <Bar dataKey="revenue" fill="#f97316" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Vehicle Performance */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <h3 className="font-heading font-semibold text-gray-900 mb-4">{t('fleetOwner.dashboard.vehiclePerformance')}</h3>
          {analytics?.vehicle_revenue?.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">{t('fleetOwner.dashboard.noData')}</div>
          ) : (
            <div className="space-y-3 overflow-y-auto max-h-48">
              {analytics?.vehicle_revenue?.slice(0, 5)?.map((v) => (
                <div key={v.vehicle_id} className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Truck size={14} className="text-orange-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{v.vehicle_name}</p>
                    <p className="text-xs text-gray-500">{t('fleetOwner.bookingsCount', { count: v.bookings })}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-gray-900">₹{v.revenue.toLocaleString('en-IN')}</p>
                    <div className="flex items-center gap-1 justify-end">
                      <Star size={11} className="text-orange-400 fill-orange-400" />
                      <span className="text-xs text-gray-500">{v.rating}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Bookings */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-heading font-semibold text-gray-900">{t('fleetOwner.dashboard.recentBookings')}</h2>
          <Link to="/fleet-owner/bookings" className="text-orange-500 text-sm font-medium hover:text-orange-600 flex items-center gap-1">
            {t('fleetOwner.dashboard.viewAll')} <ArrowRight size={14} />
          </Link>
        </div>
        {!dashboard?.recent_bookings?.length ? (
          <div className="py-12 text-center text-gray-400 text-sm">{t('fleetOwner.dashboard.noBookings')}</div>
        ) : (
          <div className="divide-y divide-gray-50">
            {dashboard.recent_bookings.map((b) => (
              <div key={b.id} className="px-6 py-4 flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">{b.vehicle_detail?.name}</p>
                  <p className="text-xs text-gray-500">#{b.booking_number} · {b.customer_name}</p>
                </div>
                <div className="text-right">
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                    b.status === 'pending' ? 'bg-yellow-50 text-yellow-700' :
                    b.status === 'completed' ? 'bg-green-50 text-green-700' :
                    'bg-blue-50 text-blue-700'
                  }`}>{t(`status.${b.status}`, { defaultValue: b.status })}</span>
                  <p className="text-sm font-semibold text-gray-900 mt-1">₹{Number(b.total_amount).toLocaleString('en-IN')}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
