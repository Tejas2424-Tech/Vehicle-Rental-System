import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Truck, Calendar, MapPin, CreditCard, Eye, X, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { bookingAPI } from '@/services/api'
import toast from 'react-hot-toast'

const STATUS_COLORS = {
  pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  approved: 'bg-blue-50 text-blue-700 border-blue-200',
  payment_pending: 'bg-orange-50 text-orange-700 border-orange-200',
  confirmed: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  driver_assigned: 'bg-purple-50 text-purple-700 border-purple-200',
  in_progress: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  completed: 'bg-green-50 text-green-700 border-green-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
}

function CancelModal({ booking, onConfirm, onClose, isPending }) {
  const { t } = useTranslation()
  const [reason, setReason] = useState('')
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-semibold text-gray-900">{t('customer.cancel.title')}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={16} /></button>
        </div>
        <p className="text-sm text-gray-500 mb-4">
          {t('customer.cancel.confirm')} <strong>#{booking.booking_number}</strong>?{' '}
          {t('customer.cancel.cannotUndo')}
        </p>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder={t('customer.cancel.reasonPlaceholder')} rows={3}
          className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none resize-none mb-4" />
        <div className="flex gap-3">
          <button onClick={() => onConfirm(booking.id, reason)} disabled={isPending}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-red-600 text-white rounded-xl text-sm font-medium hover:bg-red-700 disabled:opacity-50">
            {isPending ? <Loader2 size={14} className="animate-spin" /> : null}
            {t('customer.cancel.cancelBooking')}
          </button>
          <button onClick={onClose} className="px-5 py-3 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">
            {t('customer.cancel.keep')}
          </button>
        </div>
      </div>
    </div>
  )
}

function BookingCard({ booking, onCancel }) {
  const { t } = useTranslation()
  const canCancel = ['pending', 'approved', 'payment_pending', 'confirmed'].includes(booking.status)
  const statusColor = STATUS_COLORS[booking.status] || 'bg-gray-50 text-gray-700 border-gray-200'

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-orange-100 rounded-xl flex items-center justify-center flex-shrink-0">
            <Truck size={18} className="text-orange-600" />
          </div>
          <div>
            <p className="font-semibold text-gray-900 text-sm">{booking.vehicle_detail?.name || t('customer.bookings.vehicle')}</p>
            <p className="text-xs text-gray-400">#{booking.booking_number}</p>
          </div>
        </div>
        <span className={`text-xs px-2.5 py-1 rounded-full font-medium border flex-shrink-0 ${statusColor}`}>
          {t(`status.${booking.status}`, { defaultValue: booking.status?.replace(/_/g, ' ') })}
        </span>
      </div>

      <div className="grid sm:grid-cols-2 gap-2 text-sm text-gray-600 mb-4">
        <div className="flex items-center gap-2">
          <Calendar size={13} className="text-gray-400 flex-shrink-0" />
          {new Date(booking.pickup_date).toLocaleDateString('en-IN')} → {new Date(booking.return_date).toLocaleDateString('en-IN')}
          <span className="text-gray-400">({t('customer.bookings.daysShort', { count: booking.total_days })})</span>
        </div>
        <div className="flex items-center gap-2 font-semibold text-gray-900">
          <CreditCard size={13} className="text-gray-400 flex-shrink-0" />
          ₹{Number(booking.total_amount).toLocaleString('en-IN')}
        </div>
        <div className="flex items-center gap-2 sm:col-span-2 truncate">
          <MapPin size={13} className="text-gray-400 flex-shrink-0" />
          <span className="truncate">{booking.pickup_address}</span>
        </div>
      </div>

      <div className="flex gap-2 pt-3 border-t border-gray-50">
        <Link to={`/booking/${booking.id}`}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50 transition-colors">
          <Eye size={14} /> {t('customer.bookings.viewDetails')}
        </Link>
        {['in_progress', 'driver_assigned', 'started', 'pickup_reached', 'confirmed', 'approved'].includes(booking.status) && (
          <Link to={`/tracking/${booking.id}`}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 transition-colors">
            <MapPin size={14} /> {t('customer.bookings.track')}
          </Link>
        )}
        {booking.status === 'payment_pending' && (
          <Link to={`/booking/${booking.id}/payment`}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 transition-colors">
            <CreditCard size={14} /> {t('customer.bookings.payNow')}
          </Link>
        )}
        {canCancel && (
          <button onClick={() => onCancel(booking)}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-200 text-red-600 text-sm font-medium hover:bg-red-50 transition-colors">
            <X size={14} /> {t('customer.bookings.cancel')}
          </button>
        )}
      </div>
    </motion.div>
  )
}

export default function CustomerBookings() {
  const { t } = useTranslation()
  const [statusFilter, setStatusFilter] = useState('')
  const [cancelTarget, setCancelTarget] = useState(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['customer-bookings', statusFilter],
    queryFn: () => bookingAPI.customerList({ status: statusFilter || undefined }),
  })
  const bookings = data?.data?.data?.results || data?.data?.data || []

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }) => bookingAPI.cancel(id, { cancellation_reason: reason }),
    onSuccess: () => {
      toast.success(t('customer.cancel.success'))
      queryClient.invalidateQueries(['customer-bookings'])
      queryClient.invalidateQueries(['customer-dashboard'])
      setCancelTarget(null)
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('customer.cancel.failed')),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('customer.bookings.title')}</h1>
          <p className="text-gray-500 text-sm mt-0.5">{t('customer.bookings.count', { count: bookings.length })}</p>
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none">
          <option value="">{t('customer.bookings.allStatus')}</option>
          {Object.keys(STATUS_COLORS).map((s) => (
            <option key={s} value={s}>{t(`status.${s}`, { defaultValue: s.replace(/_/g, ' ') })}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-44 skeleton rounded-2xl" />)}
        </div>
      ) : bookings.length === 0 ? (
        <div className="text-center py-24 bg-white rounded-2xl border border-gray-100">
          <div className="text-5xl mb-4">📋</div>
          <h3 className="font-heading font-semibold text-gray-900 mb-2">{t('customer.bookings.noBookings')}</h3>
          <p className="text-gray-500 text-sm mb-4">{t('customer.bookings.noBookingsDesc')}</p>
          <Link to="/vehicles" className="btn-primary px-6 py-2.5 text-sm inline-block">{t('customer.bookings.browseVehicles')}</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <BookingCard key={b.id} booking={b} onCancel={setCancelTarget} />
          ))}
        </div>
      )}

      {cancelTarget && (
        <CancelModal
          booking={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onConfirm={(id, reason) => cancelMutation.mutate({ id, reason })}
          isPending={cancelMutation.isPending}
        />
      )}
    </div>
  )
}
