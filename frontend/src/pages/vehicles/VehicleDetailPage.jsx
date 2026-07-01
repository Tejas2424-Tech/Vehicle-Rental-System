import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { MapPin, Star, Truck, Shield, CheckCircle, ChevronLeft, ChevronRight, Loader2, User, Calendar, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { vehicleAPI, bookingAPI, reviewAPI } from '@/services/api'
import { useAuth } from '@/context/AuthContext'
import toast from 'react-hot-toast'

function ImageGallery({ images, name }) {
  const [idx, setIdx] = useState(0)
  const all = images?.length ? images : []

  return (
    <div className="space-y-3">
      <div className="relative h-80 lg:h-96 rounded-2xl overflow-hidden bg-gray-100">
        {all[idx] ? (
          <img src={all[idx].image} alt={name} className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Truck size={64} className="text-gray-300" />
          </div>
        )}
        {all.length > 1 && (
          <>
            <button onClick={() => setIdx((i) => (i - 1 + all.length) % all.length)}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/80 backdrop-blur-sm rounded-full flex items-center justify-center shadow hover:bg-white">
              <ChevronLeft size={18} />
            </button>
            <button onClick={() => setIdx((i) => (i + 1) % all.length)}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/80 backdrop-blur-sm rounded-full flex items-center justify-center shadow hover:bg-white">
              <ChevronRight size={18} />
            </button>
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
              {all.map((_, i) => (
                <button key={i} onClick={() => setIdx(i)}
                  className={`h-1.5 rounded-full transition-all ${i === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/50'}`} />
              ))}
            </div>
          </>
        )}
      </div>
      {all.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {all.map((img, i) => (
            <button key={i} onClick={() => setIdx(i)}
              className={`flex-shrink-0 w-16 h-14 rounded-xl overflow-hidden border-2 transition-colors ${i === idx ? 'border-orange-500' : 'border-transparent'}`}>
              <img src={img.image} alt="" className="w-full h-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function BookingWidget({ vehicle }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [form, setForm] = useState({ pickup_date: '', return_date: '', pickup_address: '', drop_address: '', need_driver: false, notes: '' })

  const days = form.pickup_date && form.return_date
    ? Math.max(1, Math.ceil((new Date(form.return_date) - new Date(form.pickup_date)) / 86400000))
    : 0

  const { data: priceData } = useQuery({
    queryKey: ['price-calc', vehicle.id, form.pickup_date, form.return_date, form.need_driver],
    queryFn: () => vehicleAPI.calculatePrice({
      vehicle_id: vehicle.id,
      start_date: form.pickup_date,
      end_date: form.return_date,
      need_driver: form.need_driver,
    }),
    enabled: !!(form.pickup_date && form.return_date && days > 0),
  })
  const price = priceData?.data?.data

  const createMutation = useMutation({
    mutationFn: () => bookingAPI.create({
      vehicle: vehicle.id,
      pickup_date: form.pickup_date,
      return_date: form.return_date,
      pickup_address: form.pickup_address,
      drop_address: form.drop_address,
      need_driver: form.need_driver,
      notes: form.notes,
    }),
    onSuccess: (res) => {
      toast.success(t('vehicles.booking.created'))
      navigate(`/booking/${res.data.data.id}/payment`)
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('vehicles.booking.failed')),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!user) { navigate('/login'); return }
    if (!form.pickup_date || !form.return_date || !form.pickup_address) {
      toast.error(t('vehicles.booking.fillRequired'))
      return
    }
    createMutation.mutate()
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-lg p-6 sticky top-28">
      <div className="flex items-baseline gap-1 mb-4">
        <span className="text-2xl font-bold text-orange-600">₹{Number(vehicle.price_per_day).toLocaleString('en-IN')}</span>
        <span className="text-gray-400 text-sm">{t('vehicles.booking.perDay')}</span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-gray-500 block mb-1">{t('vehicles.booking.pickupDate')} *</label>
            <input type="date" value={form.pickup_date} min={new Date().toISOString().split('T')[0]}
              onChange={(e) => setForm((f) => ({ ...f, pickup_date: e.target.value }))}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30" />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">{t('vehicles.booking.returnDate')} *</label>
            <input type="date" value={form.return_date} min={form.pickup_date || new Date().toISOString().split('T')[0]}
              onChange={(e) => setForm((f) => ({ ...f, return_date: e.target.value }))}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30" />
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-500 block mb-1">{t('vehicles.booking.pickupAddress')} *</label>
          <input type="text" value={form.pickup_address} placeholder={t('vehicles.booking.pickupAddressPlaceholder')}
            onChange={(e) => setForm((f) => ({ ...f, pickup_address: e.target.value }))}
            className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30" />
        </div>

        <div>
          <label className="text-xs text-gray-500 block mb-1">{t('vehicles.booking.dropAddress')}</label>
          <input type="text" value={form.drop_address} placeholder={t('vehicles.booking.dropAddressPlaceholder')}
            onChange={(e) => setForm((f) => ({ ...f, drop_address: e.target.value }))}
            className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30" />
        </div>

        {vehicle.driver_available && (
          <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700 py-2 px-3 bg-gray-50 rounded-xl">
            <input type="checkbox" checked={form.need_driver}
              onChange={(e) => setForm((f) => ({ ...f, need_driver: e.target.checked }))}
              className="accent-orange-500" />
            {t('vehicles.booking.includeDriver', { cost: Number(vehicle.driver_cost_per_day || 0).toLocaleString('en-IN') })}
          </label>
        )}

        <div>
          <label className="text-xs text-gray-500 block mb-1">{t('vehicles.booking.notes')}</label>
          <textarea value={form.notes} placeholder={t('vehicles.booking.notesPlaceholder')}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            rows={2} className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none resize-none" />
        </div>

        {price && days > 0 && (
          <div className="bg-orange-50 rounded-xl p-3 space-y-1 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>{t('vehicles.booking.base', { days })}</span>
              <span>₹{Number(price.base_amount || 0).toLocaleString('en-IN')}</span>
            </div>
            {price.driver_charge > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>{t('vehicles.booking.driver')}</span>
                <span>₹{Number(price.driver_charge).toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600">
              <span>{t('vehicles.booking.gst')}</span>
              <span>₹{Number(price.gst_amount || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between font-semibold text-gray-900 pt-1 border-t border-orange-200">
              <span>{t('vehicles.booking.total')}</span>
              <span>₹{Number(price.total_amount || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>
        )}

        <button type="submit" disabled={createMutation.isPending || vehicle.status !== 'available'}
          className="w-full btn-primary py-3.5 flex items-center justify-center gap-2 font-medium">
          {createMutation.isPending ? <Loader2 size={18} className="animate-spin" /> : null}
          {vehicle.status !== 'available' ? t('vehicles.booking.notAvailable') : user ? t('vehicles.booking.bookNow') : t('vehicles.booking.loginToBook')}
        </button>
      </form>

      <p className="text-xs text-gray-400 text-center mt-3">{t('vehicles.booking.freeCancellation')}</p>
    </div>
  )
}

function ReviewCard({ review }) {
  const { t } = useTranslation()
  return (
    <div className="border-b border-gray-50 pb-4 last:border-0">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
          {review.customer?.full_name?.[0]?.toUpperCase() || 'U'}
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-900">{review.customer?.full_name || t('vehicles.detail.user')}</p>
            <div className="flex gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={12} className={i < review.rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200'} />
              ))}
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-0.5">{new Date(review.created_at).toLocaleDateString('en-IN')}</p>
          {review.comment && <p className="text-sm text-gray-600 mt-1.5">{review.comment}</p>}
        </div>
      </div>
    </div>
  )
}

export default function VehicleDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['vehicle', id],
    queryFn: () => vehicleAPI.get(id),
  })
  const { data: reviewsData } = useQuery({
    queryKey: ['vehicle-reviews', id],
    queryFn: () => reviewAPI.vehicleReviews(id),
    enabled: !!id,
  })
  const vehicle = data?.data?.data
  const reviews = reviewsData?.data?.data?.results || []

  if (isLoading) {
    return (
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="h-96 skeleton rounded-2xl" />
          <div className="h-40 skeleton rounded-2xl" />
        </div>
        <div className="h-96 skeleton rounded-2xl" />
      </div>
    )
  }

  if (isError || !vehicle) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="text-center">
          <div className="text-5xl mb-4">🚛</div>
          <h2 className="text-xl font-heading font-bold text-gray-900">{t('vehicles.detail.notFound')}</h2>
          <p className="text-gray-500 mt-2 text-sm">{t('vehicles.detail.notFoundDesc')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="grid lg:grid-cols-3 gap-8">
      {/* Left column */}
      <div className="lg:col-span-2 space-y-6">
        <ImageGallery images={vehicle.images} name={vehicle.name} />

        {/* Title + Meta */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-heading font-bold text-gray-900">{vehicle.name}</h1>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-gray-500">
                <span className="flex items-center gap-1"><MapPin size={14} />{vehicle.location_city}, {vehicle.location_state}</span>
                <span>{t(`vehicleCategory.${vehicle.category}`, { defaultValue: vehicle.category?.replace(/_/g, ' ') })}</span>
                <span>{vehicle.year}</span>
                {vehicle.rating > 0 && (
                  <span className="flex items-center gap-1 text-yellow-600 font-medium">
                    <Star size={14} className="fill-yellow-400 text-yellow-400" />
                    {vehicle.rating} ({t('vehicles.detail.reviewsInline', { count: vehicle.total_reviews })})
                  </span>
                )}
              </div>
            </div>
            <span className={`text-sm px-3 py-1.5 rounded-full font-medium border flex-shrink-0 ${
              vehicle.status === 'available' ? 'bg-green-50 text-green-700 border-green-200' :
              'bg-red-50 text-red-700 border-red-200'
            }`}>
              {t(`vehicleStatus.${vehicle.status}`, { defaultValue: vehicle.status })}
            </span>
          </div>

          {vehicle.description && (
            <p className="text-gray-600 text-sm mt-4 leading-relaxed">{vehicle.description}</p>
          )}
        </div>

        {/* Specs */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="font-heading font-semibold text-gray-900 mb-4">{t('vehicles.detail.specifications')}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            {[
              [t('vehicles.detail.registration'), vehicle.registration_number],
              [t('vehicles.detail.fuelType'), t(`fuelType.${vehicle.fuel_type}`, { defaultValue: vehicle.fuel_type?.toUpperCase() })],
              [t('vehicles.detail.capacity'), vehicle.capacity_tons ? `${vehicle.capacity_tons} MT` : null],
              [t('vehicles.detail.mileage'), vehicle.mileage_kmpl ? `${vehicle.mileage_kmpl} km/l` : null],
              [t('vehicles.detail.transmission'), vehicle.transmission],
              [t('vehicles.detail.engine'), vehicle.engine_cc ? `${vehicle.engine_cc}cc` : null],
              [t('vehicles.detail.wheelbase'), vehicle.wheelbase ? `${vehicle.wheelbase}mm` : null],
              [t('vehicles.detail.gpsTracking'), vehicle.has_gps ? t('vehicles.detail.available') : null],
            ].filter(([, v]) => v).map(([label, val]) => (
              <div key={label} className="p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-400 mb-0.5">{label}</p>
                <p className="text-gray-700 font-medium capitalize">{val}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Features */}
        {vehicle.features?.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="font-heading font-semibold text-gray-900 mb-4">{t('vehicles.detail.features')}</h2>
            <div className="flex flex-wrap gap-2">
              {vehicle.features.map((f, i) => (
                <span key={i} className="flex items-center gap-1.5 text-sm px-3 py-1.5 bg-green-50 text-green-700 rounded-full">
                  <CheckCircle size={13} /> {f.name || f}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Pricing */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="font-heading font-semibold text-gray-900 mb-4">{t('vehicles.detail.pricing')}</h2>
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              { label: t('vehicles.detail.daily'), value: vehicle.price_per_day },
              { label: t('vehicles.detail.weekly'), value: vehicle.price_per_week },
              { label: t('vehicles.detail.monthly'), value: vehicle.price_per_month },
            ].filter((r) => r.value).map((r) => (
              <div key={r.label} className="p-4 rounded-xl border border-gray-100 text-center">
                <p className="text-xs text-gray-400 mb-1">{r.label}</p>
                <p className="text-xl font-bold text-orange-600">₹{Number(r.value).toLocaleString('en-IN')}</p>
              </div>
            ))}
          </div>
          {vehicle.security_deposit && (
            <p className="text-xs text-gray-400 mt-3 flex items-center gap-1.5">
              <Shield size={12} />
              {t('vehicles.detail.securityDeposit', { amount: Number(vehicle.security_deposit).toLocaleString('en-IN') })}
            </p>
          )}
        </div>

        {/* Owner */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="font-heading font-semibold text-gray-900 mb-4">{t('vehicles.detail.aboutOwner')}</h2>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white font-semibold">
              {vehicle.owner?.full_name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div>
              <p className="font-semibold text-gray-900">{vehicle.owner?.full_name || t('vehicles.detail.owner')}</p>
              <p className="text-xs text-gray-500">{t('vehicles.detail.verifiedOwner')}</p>
            </div>
          </div>
        </div>

        {/* Reviews */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="font-heading font-semibold text-gray-900 mb-4">
            {t('vehicles.detail.reviewsTitle', { count: vehicle.total_reviews || 0 })}
          </h2>
          {reviews.length === 0 ? (
            <p className="text-gray-400 text-sm">{t('vehicles.detail.noReviews')}</p>

          ) : (
            <div className="space-y-4">
              {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
            </div>
          )}
        </div>
      </div>

      {/* Booking widget */}
      <div>
        <BookingWidget vehicle={vehicle} />
      </div>
    </div>
  )
}
