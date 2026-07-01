import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Users, Truck, BookOpen, DollarSign, AlertCircle, TrendingUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { analyticsAPI } from '@/services/api'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, LineChart, Line
} from 'recharts'

function StatCard({ title, value, icon: Icon, color, subtitle }) {
  const colorMap = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    orange: 'bg-orange-50 text-orange-600',
    purple: 'bg-purple-50 text-purple-600',
    red: 'bg-red-50 text-red-600',
    teal: 'bg-teal-50 text-teal-600',
  }
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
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

export default function AdminDashboard() {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: analyticsAPI.adminDashboard,
  })
  const dashboard = data?.data?.data

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-28 skeleton rounded-2xl" />)}
        </div>
      </div>
    )
  }

  const totals = dashboard?.totals || {}
  const revenue = dashboard?.revenue || {}
  const pending = dashboard?.pending_approvals || {}

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-heading font-bold text-gray-900">{t('admin.dashboard.title')}</h1>
        <p className="text-gray-500 mt-1">{t('admin.dashboard.subtitle')}</p>
      </div>

      {/* Pending Approvals Alert */}
      {(pending.vehicles > 0 || pending.fleet_owners > 0 || pending.drivers > 0) && (
        <div className="p-4 bg-orange-50 border border-orange-200 rounded-2xl flex items-start gap-3">
          <AlertCircle size={20} className="text-orange-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-orange-800 text-sm">{t('admin.dashboard.pendingApprovals')}</p>
            <p className="text-xs text-orange-600 mt-0.5">
              {pending.vehicles > 0 && `${t('admin.dashboard.vehiclesCount', { count: pending.vehicles })} · `}
              {pending.fleet_owners > 0 && `${t('admin.dashboard.fleetOwnersCount', { count: pending.fleet_owners })} · `}
              {pending.drivers > 0 && t('admin.dashboard.driversCount', { count: pending.drivers })}
              {' '}{t('admin.dashboard.awaitingReview')}
            </p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('admin.dashboard.totalUsers')} value={(totals.users || 0).toLocaleString()} icon={Users} color="blue" />
        <StatCard title={t('admin.dashboard.totalVehicles')} value={(totals.vehicles || 0).toLocaleString()} icon={Truck} color="orange" />
        <StatCard title={t('admin.dashboard.activeBookings')} value={(totals.active_bookings || 0).toLocaleString()} icon={BookOpen} color="purple" />
        <StatCard
          title={t('admin.dashboard.totalRevenue')}
          value={`₹${((revenue.total || 0) / 100000).toFixed(1)}L`}
          icon={DollarSign}
          color="green"
          subtitle={t('admin.dashboard.last30days', { amount: ((revenue.last_30_days || 0) / 1000).toFixed(0) })}
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title={t('admin.dashboard.customers')} value={(totals.customers || 0).toLocaleString()} icon={Users} color="teal" />
        <StatCard title={t('admin.dashboard.fleetOwners')} value={(totals.fleet_owners || 0).toLocaleString()} icon={Truck} color="blue" />
        <StatCard title={t('admin.dashboard.drivers')} value={(totals.drivers || 0).toLocaleString()} icon={Users} color="purple" />
        <StatCard title={t('admin.dashboard.pending')} value={(totals.pending_bookings || 0).toLocaleString()} icon={AlertCircle} color="red" />
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <h3 className="font-heading font-semibold text-gray-900 mb-4">{t('admin.dashboard.revenue30')}</h3>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={dashboard?.revenue_chart || []}>
              <defs>
                <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }}
                tickFormatter={(d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v) => [`₹${v.toLocaleString('en-IN')}`, t('admin.dashboard.revenue')]}
                labelFormatter={(d) => new Date(d).toLocaleDateString('en-IN')} />
              <Area type="monotone" dataKey="revenue" stroke="#f97316" strokeWidth={2}
                fill="url(#revenueGradient)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <h3 className="font-heading font-semibold text-gray-900 mb-4">{t('admin.dashboard.dailyBookings')}</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={dashboard?.booking_chart || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }}
                tickFormatter={(d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <Tooltip labelFormatter={(d) => new Date(d).toLocaleDateString('en-IN')} />
              <Bar dataKey="bookings" fill="#6366f1" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm lg:col-span-2">
          <h3 className="font-heading font-semibold text-gray-900 mb-4">{t('admin.dashboard.userGrowth')}</h3>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={dashboard?.user_chart || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }}
                tickFormatter={(d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <Tooltip labelFormatter={(d) => new Date(d).toLocaleDateString('en-IN')} />
              <Line type="monotone" dataKey="users" stroke="#16a34a" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
