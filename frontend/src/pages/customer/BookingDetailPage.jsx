import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Truck, Calendar, MapPin, CreditCard, User, CheckCircle, Clock, ArrowRight, X, Loader2, Phone, Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { bookingAPI } from '@/services/api'
import toast from 'react-hot-toast'

const TIMELINE_ICONS = {
  created: Clock,
  approved: CheckCircle,
  payment_received: CreditCard,
  driver_assigned: User,
  started: ArrowRight,
  completed: CheckCircle,
  cancelled: Clock,
}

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

function InfoRow({ label, value }) {
  if (!value) return null
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-gray-50 last:border-0">
      <span className="text-sm text-gray-500 flex-shrink-0">{label}</span>
      <span className="text-sm text-gray-900 text-right font-medium">{value}</span>
    </div>
  )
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

export default function BookingDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const queryClient = useQueryClient()
  const [cancelTarget, setCancelTarget] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['booking', id],
    queryFn: () => bookingAPI.get(id),
  })
  const booking = data?.data?.data

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }) => bookingAPI.cancel(id, { cancellation_reason: reason }),
    onSuccess: () => {
      toast.success(t('customer.cancel.success'))
      queryClient.invalidateQueries(['booking', id])
      queryClient.invalidateQueries(['customer-dashboard'])
      queryClient.invalidateQueries(['customer-bookings'])
      setCancelTarget(null)
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('customer.cancel.failed')),
  })

  const canCancel = ['pending', 'approved', 'payment_pending', 'confirmed'].includes(booking?.status)

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-2xl mx-auto">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 skeleton rounded-2xl" />)}
      </div>
    )
  }

  if (!booking) {
    return (
      <div className="text-center py-24">
        <p className="text-gray-500">{t('customer.detail.notFound')}</p>
        <Link to="/bookings" className="text-orange-500 text-sm mt-2 inline-block">{t('customer.detail.backToBookings')}</Link>
      </div>
    )
  }

  const statusColor = STATUS_COLORS[booking.status] || 'bg-gray-50 text-gray-700 border-gray-200'

  return (
    <>
      <div className="max-w-2xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-heading font-bold text-gray-900">{t('customer.detail.title')}</h1>
            <p className="text-gray-500 text-sm mt-0.5">#{booking.booking_number}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`text-sm px-3 py-1.5 rounded-full font-medium border ${statusColor}`}>
              {t(`status.${booking.status}`, { defaultValue: booking.status?.replace(/_/g, ' ') })}
            </span>
            {canCancel && (
              <button onClick={() => setCancelTarget(booking)}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-200 text-red-600 text-sm font-medium hover:bg-red-50 transition-colors">
                <X size={16} /> {t('customer.detail.cancel')}
              </button>
            )}
          </div>
        </div>

      {/* Vehicle Card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex gap-4">
        <div className="w-20 h-16 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
          {booking.vehicle_detail?.primary_image
            ? <img src={booking.vehicle_detail.primary_image} alt="" className="w-full h-full object-cover" />
            : <div className="w-full h-full flex items-center justify-center"><Truck size={20} className="text-gray-400" /></div>
          }
        </div>
        <div>
          <p className="font-semibold text-gray-900">{booking.vehicle_detail?.name}</p>
          <p className="text-xs text-gray-500 capitalize mt-0.5">
            {booking.vehicle_detail?.category?.replace(/_/g, ' ')} · {booking.vehicle_detail?.year}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">{booking.vehicle_detail?.city}</p>
        </div>
        <Link to={`/vehicles/${booking.vehicle}`} className="ml-auto text-xs text-orange-500 hover:text-orange-600 font-medium self-start">
          {t('customer.detail.view')}
        </Link>
      </div>

      {/* Booking Info */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h2 className="font-heading font-semibold text-gray-900 mb-2">{t('customer.detail.bookingInfo')}</h2>
        <InfoRow label={t('customer.detail.pickupDate')} value={new Date(booking.pickup_date).toLocaleDateString('en-IN', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })} />
        <InfoRow label={t('customer.detail.returnDate')} value={new Date(booking.return_date).toLocaleDateString('en-IN', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })} />
        <InfoRow label={t('customer.detail.duration')} value={t('customer.dashboard.days', { count: booking.total_days })} />
        <InfoRow label={t('customer.detail.pickupAddress')} value={booking.pickup_address} />
        {booking.drop_address && <InfoRow label={t('customer.detail.dropAddress')} value={booking.drop_address} />}
        <InfoRow label={t('customer.detail.driverRequested')} value={booking.with_driver ? t('customer.detail.yes') : t('customer.detail.no')} />
        {booking.customer_notes && <InfoRow label={t('customer.detail.notes')} value={booking.customer_notes} />}
      </div>

      {/* Assigned Driver */}
      {booking.driver_detail && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h2 className="font-heading font-semibold text-gray-900 mb-3">{t('customer.detail.assignedDriver')}</h2>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
              <User size={22} className="text-indigo-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-900">{booking.driver_detail.name}</p>
              <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                <Star size={12} className="text-amber-400 fill-amber-400" />
                {Number(booking.driver_detail.rating).toFixed(1)}
              </p>
            </div>
            {booking.driver_detail.phone && (
              <a href={`tel:${booking.driver_detail.phone}`}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-sm font-medium hover:bg-indigo-100 transition-colors">
                <Phone size={14} /> {t('customer.detail.callDriver')}
              </a>
            )}
          </div>
        </div>
      )}

      {/* Payment Breakdown */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h2 className="font-heading font-semibold text-gray-900 mb-2">{t('customer.detail.paymentBreakdown')}</h2>
        <InfoRow label={t('customer.detail.baseAmount')} value={`₹${Number(booking.base_amount || 0).toLocaleString('en-IN')}`} />
        {booking.driver_amount > 0 && <InfoRow label={t('customer.detail.driverCharge')} value={`₹${Number(booking.driver_amount).toLocaleString('en-IN')}`} />}
        {booking.security_deposit > 0 && <InfoRow label={t('customer.detail.securityDeposit')} value={`₹${Number(booking.security_deposit).toLocaleString('en-IN')}`} />}
        <InfoRow label={t('customer.detail.gst')} value={`₹${Number(booking.gst_amount || 0).toLocaleString('en-IN')}`} />
        <InfoRow label={t('customer.detail.platformFee')} value={`₹${Number(booking.platform_fee || 0).toLocaleString('en-IN')}`} />
        <div className="flex items-center justify-between pt-3 border-t border-gray-100">
          <span className="font-semibold text-gray-900">{t('customer.detail.total')}</span>
          <span className="font-bold text-xl text-orange-600">₹{Number(booking.total_amount).toLocaleString('en-IN')}</span>
        </div>
        {booking.status === 'payment_pending' && (
          <Link to={`/booking/${booking.id}/payment`}
            className="mt-4 w-full btn-primary py-3 flex items-center justify-center gap-2 text-sm font-medium">
            <CreditCard size={16} /> {t('customer.detail.proceedToPayment')}
          </Link>
        )}
      </div>

      {/* Timeline */}
      {booking.timeline?.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h2 className="font-heading font-semibold text-gray-900 mb-4">{t('customer.detail.timeline')}</h2>
          <div className="space-y-4">
            {booking.timeline.map((entry, i) => {
              const Icon = TIMELINE_ICONS[entry.status] || Clock
              return (
                <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  className="flex gap-3">
                  <div className="relative flex flex-col items-center">
                    <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                      <Icon size={14} className="text-orange-600" />
                    </div>
                    {i < booking.timeline.length - 1 && (
                      <div className="w-0.5 flex-1 bg-gray-100 mt-1" style={{ minHeight: 16 }} />
                    )}
                  </div>
                  <div className="pb-4">
                    <p className="text-sm font-medium text-gray-900 capitalize">{t(`status.${entry.status}`, { defaultValue: entry.status?.replace(/_/g, ' ') })}</p>
                    {entry.note && <p className="text-xs text-gray-500 mt-0.5">{entry.note}</p>}
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(entry.created_at).toLocaleString('en-IN')}
                    </p>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}

      {/* Track button */}
      {['in_progress', 'driver_assigned', 'started', 'pickup_reached', 'confirmed', 'approved'].includes(booking.status) && (
        <Link to={`/tracking/${booking.id}`}
          className="w-full btn-primary py-3.5 flex items-center justify-center gap-2 font-medium rounded-2xl">
          <MapPin size={18} /> {t('customer.detail.trackLive')}
        </Link>
      )}
    </div>
    {cancelTarget && (
      <CancelModal
        booking={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={(id, reason) => cancelMutation.mutate({ id, reason })}
        isPending={cancelMutation.isPending}
      />
    )}
  </>
)
}
