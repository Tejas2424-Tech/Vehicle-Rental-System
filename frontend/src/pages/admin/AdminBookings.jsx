import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Search, Calendar, User, Truck, ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { bookingAPI } from '@/services/api'

const STATUS_CONFIG = {
  pending: { bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200' },
  approved: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  payment_pending: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  confirmed: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  driver_assigned: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  in_progress: { bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-200' },
  completed: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
  cancelled: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
}

function StatusBadge({ status }) {
  const { t } = useTranslation()
  const c = STATUS_CONFIG[status] || { bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-200' }
  return (
    <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${c.bg} ${c.text} ${c.border}`}>
      {t(`status.${status}`, { defaultValue: status?.replace(/_/g, ' ') })}
    </span>
  )
}

function BookingRow({ booking }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <div className="border-b border-gray-50 last:border-0">
      <div
        className="px-6 py-4 flex items-center gap-4 hover:bg-gray-50/50 transition-colors cursor-pointer"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <p className="text-sm font-medium text-gray-900">#{booking.booking_number}</p>
            <StatusBadge status={booking.status} />
          </div>
          <p className="text-xs text-gray-400 truncate">
            {booking.customer_name} · {booking.vehicle_detail?.name || 'Vehicle'}
          </p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-sm font-semibold text-gray-900">₹{Number(booking.total_amount).toLocaleString('en-IN')}</p>
          <p className="text-xs text-gray-400">{t('customer.dashboard.days', { count: booking.total_days })}</p>
        </div>
        <ChevronDown size={15} className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </div>
      {open && (
        <div className="px-6 pb-4 bg-gray-50/30 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-xs text-gray-400 mb-0.5 flex items-center gap-1"><User size={10} /> {t('admin.bookings.customer')}</p>
            <p className="text-gray-700">{booking.customer_name}</p>
            <p className="text-xs text-gray-400">{booking.customer_phone || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-0.5 flex items-center gap-1"><Truck size={10} /> {t('admin.bookings.vehicle')}</p>
            <p className="text-gray-700">{booking.vehicle_detail?.name || '—'}</p>
            <p className="text-xs text-gray-400">{booking.owner_name}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-0.5 flex items-center gap-1"><Calendar size={10} /> {t('admin.bookings.dates')}</p>
            <p className="text-gray-700">{new Date(booking.pickup_date).toLocaleDateString('en-IN')}</p>
            <p className="text-xs text-gray-400">→ {new Date(booking.return_date).toLocaleDateString('en-IN')}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-0.5">{t('admin.bookings.breakdown')}</p>
            <p className="text-gray-700">{t('admin.bookings.base')}: ₹{Number(booking.base_amount || 0).toLocaleString('en-IN')}</p>
            <p className="text-xs text-gray-400">{t('admin.bookings.gst')}: ₹{Number(booking.gst_amount || 0).toLocaleString('en-IN')}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-gray-400 mb-0.5">{t('admin.bookings.pickup')}</p>
            <p className="text-gray-700">{booking.pickup_address || '—'}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-gray-400 mb-0.5">{t('admin.bookings.drop')}</p>
            <p className="text-gray-700">{booking.drop_address || '—'}</p>
          </div>
          {booking.cancellation_reason && (
            <div className="sm:col-span-2 lg:col-span-4 p-3 bg-red-50 rounded-lg">
              <p className="text-xs text-red-600 font-medium">{t('admin.bookings.cancellationReason')}</p>
              <p className="text-xs text-red-500 mt-0.5">{booking.cancellation_reason}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function AdminBookings() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['admin-bookings', search, status, page],
    queryFn: () => bookingAPI.adminList({ search, status: status || undefined, page }),
  })
  const bookings = data?.data?.data?.results || []
  const count = data?.data?.data?.count || 0
  const totalPages = Math.ceil(count / 20)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-gray-900">{t('admin.bookings.title')}</h1>
        <p className="text-gray-500 text-sm mt-1">{t('admin.bookings.totalBookings', { count })}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="search" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder={t('admin.bookings.searchPlaceholder')}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}
          className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white">
          <option value="">{t('admin.bookings.allStatus')}</option>
          {Object.keys(STATUS_CONFIG).map((s) => (
            <option key={s} value={s}>{t(`status.${s}`, { defaultValue: s.replace(/_/g, ' ') })}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-16 skeleton rounded-xl" />)}
        </div>
      ) : bookings.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
          <p className="text-gray-400 text-sm">{t('admin.bookings.noBookings')}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {bookings.map((booking) => (
            <motion.div key={booking.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <BookingRow booking={booking} />
            </motion.div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button onClick={() => setPage((p) => p - 1)} disabled={page === 1}
            className="px-4 py-2 text-sm rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50">
            {t('pagination.previous')}
          </button>
          <span className="text-sm text-gray-500">{t('pagination.pageOf', { page, total: totalPages })}</span>
          <button onClick={() => setPage((p) => p + 1)} disabled={page === totalPages}
            className="px-4 py-2 text-sm rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50">
            {t('pagination.next')}
          </button>
        </div>
      )}
    </div>
  )
}
