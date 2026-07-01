import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { bookingAPI } from '@/services/api'
import { motion } from 'framer-motion'
import { Check, X, Loader2, User, Calendar, MapPin, Truck, UserCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import AssignDriverControl from '@/components/fleet/AssignDriverControl'

function BookingCard({ booking, onApprove, onReject, isProcessing }) {
  const { t } = useTranslation()
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [reason, setReason] = useState('')

  const statusColors = {
    pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    approved: 'bg-blue-50 text-blue-700 border-blue-200',
    completed: 'bg-green-50 text-green-700 border-green-200',
    cancelled: 'bg-red-50 text-red-700 border-red-200',
    in_progress: 'bg-purple-50 text-purple-700 border-purple-200',
    driver_assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center">
              <Truck size={18} className="text-orange-600" />
            </div>
            <div>
              <p className="font-semibold text-gray-900">{booking.vehicle_detail?.name}</p>
              <p className="text-xs text-gray-500">#{booking.booking_number}</p>
            </div>
            <span className={`ml-auto text-xs px-2.5 py-0.5 rounded-full border font-medium ${statusColors[booking.status] || 'bg-gray-50 text-gray-700'}`}>
              {t(`status.${booking.status}`, { defaultValue: booking.status.replace('_', ' ') })}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2 text-gray-600">
              <User size={14} className="text-gray-400" />
              {booking.customer_name}
            </div>
            <div className="flex items-center gap-2 text-gray-600">
              <Calendar size={14} className="text-gray-400" />
              {new Date(booking.pickup_date).toLocaleDateString('en-IN')} → {new Date(booking.return_date).toLocaleDateString('en-IN')}
            </div>
            <div className="flex items-center gap-2 text-gray-600">
              <MapPin size={14} className="text-gray-400" />
              <span className="truncate">{booking.pickup_address}</span>
            </div>
            <div className="font-semibold text-gray-900">
              ₹{Number(booking.total_amount).toLocaleString('en-IN')}
              <span className="text-xs text-gray-400 font-normal ml-1">
                ({t('customer.dashboard.days', { count: booking.total_days })})
              </span>
            </div>
            {booking.driver_name && (
              <div className="flex items-center gap-2 text-gray-600">
                <UserCheck size={14} className="text-indigo-500" />
                {t('fleetOwner.bookings.driver')}: <span className="font-medium text-gray-800">{booking.driver_name}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {booking.status === 'pending' && (
        <div className="mt-4 flex gap-3 pt-4 border-t border-gray-50">
          <button
            onClick={() => onApprove(booking.id)}
            disabled={isProcessing}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-green-50 text-green-700 border border-green-200 text-sm font-medium hover:bg-green-100 transition-colors disabled:opacity-50"
          >
            {isProcessing ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            {t('fleetOwner.bookings.approve')}
          </button>
          <button
            onClick={() => setShowRejectModal(true)}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-sm font-medium hover:bg-red-100 transition-colors"
          >
            <X size={14} />
            {t('fleetOwner.bookings.reject')}
          </button>
        </div>
      )}

      <AssignDriverControl booking={booking} className="mt-4 pt-4 border-t border-gray-50" />

      {showRejectModal && (
        <div className="mt-4 p-4 bg-red-50 rounded-xl border border-red-100">
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('fleetOwner.bookings.rejectReasonPlaceholder')}
            className="w-full px-3 py-2 rounded-lg border border-red-200 text-sm focus:outline-none resize-none"
            rows={2}
          />
          <div className="flex gap-2 mt-2">
            <button onClick={() => onReject(booking.id, reason)}
              className="flex-1 py-2 bg-red-600 text-white text-sm rounded-lg font-medium hover:bg-red-700">
              {t('fleetOwner.bookings.confirmReject')}
            </button>
            <button onClick={() => setShowRejectModal(false)}
              className="px-4 py-2 border border-gray-200 text-sm rounded-lg text-gray-600 hover:bg-gray-50">
              {t('fleetOwner.bookings.cancel')}
            </button>
          </div>
        </div>
      )}
    </motion.div>
  )
}

export default function OwnerBookings() {
  const { t } = useTranslation()
  const [statusFilter, setStatusFilter] = useState('')
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['owner-bookings', statusFilter],
    queryFn: () => bookingAPI.ownerList({ status: statusFilter || undefined }),
  })
  const bookings = data?.data?.data?.results || data?.data?.data || []

  const approveMutation = useMutation({
    mutationFn: ({ id, action, reason }) => bookingAPI.approveBooking(id, { action, reason }),
    onSuccess: (_, vars) => {
      toast.success(vars.action === 'approve' ? t('fleetOwner.bookings.approved') : t('fleetOwner.bookings.rejected'))
      queryClient.invalidateQueries(['owner-bookings'])
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('fleetOwner.bookings.actionFailed')),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('fleetOwner.bookings.title')}</h1>
          <p className="text-gray-500 text-sm">{t('fleetOwner.bookingsCount', { count: bookings.length })}</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30"
        >
          <option value="">{t('fleetOwner.bookings.allStatus')}</option>
          <option value="pending">{t('status.pending')}</option>
          <option value="approved">{t('status.approved')}</option>
          <option value="in_progress">{t('status.in_progress')}</option>
          <option value="completed">{t('status.completed')}</option>
          <option value="cancelled">{t('status.cancelled')}</option>
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-40 skeleton rounded-2xl" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
          <div className="text-4xl mb-4">📋</div>
          <h3 className="font-semibold text-gray-900 mb-2">{t('fleetOwner.bookings.noBookings')}</h3>
          <p className="text-gray-500 text-sm">{t('fleetOwner.bookings.noBookingsDesc')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              isProcessing={approveMutation.isPending}
              onApprove={(id) => approveMutation.mutate({ id, action: 'approve' })}
              onReject={(id, reason) => approveMutation.mutate({ id, action: 'reject', reason })}
            />
          ))}
        </div>
      )}
    </div>
  )
}
