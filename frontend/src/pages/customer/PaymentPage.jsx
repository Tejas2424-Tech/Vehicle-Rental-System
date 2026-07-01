import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Shield, CheckCircle, Loader2, CreditCard, AlertCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { bookingAPI, paymentAPI } from '@/services/api'
import { useAuth } from '@/context/AuthContext'
import toast from 'react-hot-toast'

function useRazorpay() {
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (window.Razorpay) { setLoaded(true); return }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => setLoaded(true)
    document.body.appendChild(script)
    return () => { document.body.removeChild(script) }
  }, [])
  return loaded
}

export default function PaymentPage() {
  const { t } = useTranslation()
  const { id: bookingId } = useParams()  // route: /booking/:id/payment
  const navigate = useNavigate()
  const { user } = useAuth()
  const rzpLoaded = useRazorpay()
  const [processing, setProcessing] = useState(false)

  const { data: bookingData, isLoading: bookingLoading } = useQuery({
    queryKey: ['booking', bookingId],
    queryFn: () => bookingAPI.get(bookingId),
  })
  const booking = bookingData?.data?.data

  const createOrderMutation = useMutation({
    mutationFn: () => paymentAPI.createOrder({ booking: bookingId }),
  })

  const verifyMutation = useMutation({
    mutationFn: (payload) => paymentAPI.verify(payload),
    onSuccess: () => {
      toast.success(t('customer.payment.success'))
      navigate(`/booking/${bookingId}`)
    },
    onError: (err) => {
      toast.error(err.response?.data?.error?.message || t('customer.payment.verifyFailed'))
      setProcessing(false)
    },
  })

  const handlePayment = async () => {
    if (!rzpLoaded) { toast.error(t('customer.payment.gatewayNotLoaded')); return }
    setProcessing(true)
    try {
      const res = await createOrderMutation.mutateAsync()
      const order = res.data.data

      const options = {
        key: order.razorpay_key,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'FLEETORA',
        description: `Booking #${booking.booking_number}`,
        image: '/logo.png',
        order_id: order.razorpay_order_id,
        prefill: {
          name: user?.full_name || '',
          email: user?.email || '',
          contact: user?.phone_number || '',
        },
        notes: { booking_id: bookingId },
        theme: { color: '#f97316' },
        handler: (response) => {
          verifyMutation.mutate({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
            booking_id: bookingId,
          })
        },
        modal: {
          ondismiss: () => {
            setProcessing(false)
            toast(t('customer.payment.cancelled'))
          },
        },
      }
      const rzp = new window.Razorpay(options)
      rzp.open()
    } catch (err) {
      toast.error(err.response?.data?.error?.message || t('customer.payment.initiateFailed'))
      setProcessing(false)
    }
  }

  if (bookingLoading) {
    return (
      <div className="max-w-lg space-y-4">
        {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-28 skeleton rounded-2xl" />)}
      </div>
    )
  }

  if (!booking) {
    return <div className="text-center py-24 text-gray-500">{t('customer.payment.notFound')}</div>
  }

  if (booking.status === 'confirmed' || booking.status === 'in_progress' || booking.status === 'completed') {
    return (
      <div className="max-w-lg text-center py-24">
        <CheckCircle size={56} className="text-green-500 mx-auto mb-4" />
        <h2 className="text-xl font-heading font-bold text-gray-900 mb-2">{t('customer.payment.alreadyCompleted')}</h2>
        <p className="text-gray-500 text-sm">{t('customer.payment.alreadyCompletedDesc')}</p>
      </div>
    )
  }

  if (booking.status !== 'payment_pending' && booking.status !== 'approved' && booking.status !== 'pending') {
    return (
      <div className="max-w-lg text-center py-24">
        <AlertCircle size={56} className="text-orange-400 mx-auto mb-4" />
        <h2 className="text-xl font-heading font-bold text-gray-900 mb-2">{t('customer.payment.notAvailable')}</h2>
        <p className="text-gray-500 text-sm">{t('customer.payment.notAvailableState', { status: t(`status.${booking.status}`, { defaultValue: booking.status }) })}</p>
      </div>
    )
  }

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-gray-900">{t('customer.payment.title')}</h1>
        <p className="text-gray-500 text-sm mt-1">{t('customer.bookings.title')} #{booking.booking_number}</p>
      </div>

      {/* Order Summary */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="font-heading font-semibold text-gray-900 mb-4">{t('customer.payment.orderSummary')}</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between text-gray-600">
            <span>{t('customer.payment.vehicle')}</span>
            <span className="font-medium text-gray-900">{booking.vehicle_detail?.name}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>{t('customer.payment.duration')}</span>
            <span>{t('customer.dashboard.days', { count: booking.total_days })}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>{t('customer.payment.pickup')}</span>
            <span>{new Date(booking.pickup_date).toLocaleDateString('en-IN')}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>{t('customer.payment.return')}</span>
            <span>{new Date(booking.return_date).toLocaleDateString('en-IN')}</span>
          </div>
          <hr className="my-2 border-gray-100" />
          <div className="flex justify-between text-gray-600">
            <span>{t('customer.payment.baseAmount')}</span>
            <span>₹{Number(booking.base_amount || 0).toLocaleString('en-IN')}</span>
          </div>
          {booking.driver_charge > 0 && (
            <div className="flex justify-between text-gray-600">
              <span>{t('customer.payment.driverCharge')}</span>
              <span>₹{Number(booking.driver_charge).toLocaleString('en-IN')}</span>
            </div>
          )}
          {booking.security_deposit > 0 && (
            <div className="flex justify-between text-gray-600">
              <span>{t('customer.payment.securityDeposit')}</span>
              <span>₹{Number(booking.security_deposit).toLocaleString('en-IN')}</span>
            </div>
          )}
          <div className="flex justify-between text-gray-600">
            <span>{t('customer.payment.gst')}</span>
            <span>₹{Number(booking.gst_amount || 0).toLocaleString('en-IN')}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>{t('customer.payment.platformFee')}</span>
            <span>₹{Number(booking.platform_fee || 0).toLocaleString('en-IN')}</span>
          </div>
          <hr className="my-2 border-gray-100" />
          <div className="flex justify-between font-bold text-gray-900 text-base">
            <span>{t('customer.payment.total')}</span>
            <span className="text-orange-600">₹{Number(booking.total_amount).toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

      {/* Security badges */}
      <div className="flex items-center gap-4 text-xs text-gray-400 justify-center">
        <span className="flex items-center gap-1"><Shield size={12} className="text-green-500" /> {t('customer.payment.sslSecured')}</span>
        <span className="flex items-center gap-1"><CheckCircle size={12} className="text-green-500" /> {t('customer.payment.pciCompliant')}</span>
        <span className="flex items-center gap-1"><CreditCard size={12} /> {t('customer.payment.poweredBy')}</span>
      </div>

      {/* Pay Button */}
      <button
        onClick={handlePayment}
        disabled={processing || !rzpLoaded || verifyMutation.isPending}
        className="w-full btn-primary py-4 flex items-center justify-center gap-3 text-base font-semibold rounded-2xl"
      >
        {(processing || verifyMutation.isPending) ? (
          <><Loader2 size={20} className="animate-spin" /> {t('customer.payment.processing')}</>
        ) : (
          <><CreditCard size={20} /> {t('customer.payment.pay')} ₹{Number(booking.total_amount).toLocaleString('en-IN')}</>
        )}
      </button>

      <p className="text-xs text-gray-400 text-center">
        {t('customer.payment.terms')}
      </p>
    </div>
  )
}
