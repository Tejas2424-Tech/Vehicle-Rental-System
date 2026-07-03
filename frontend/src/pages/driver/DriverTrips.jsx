import { useState, useEffect, useRef, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { driverAPI, trackingAPI } from '@/services/api'
import { motion } from 'framer-motion'
import { MapPin, Calendar, Truck, CheckCircle, ArrowRight, Loader2, Navigation, Wifi } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { TRIP_STATUS } from '@/constants'
import toast from 'react-hot-toast'

const WS_BASE = import.meta.env.VITE_WS_URL || 'ws://localhost:8000'

const statusOrder = ['assigned', 'accepted', 'started', 'pickup_reached', 'in_transit', 'delivered', 'completed']
const nextStatus = {
  assigned: 'accepted',
  accepted: 'started',
  started: 'pickup_reached',
  pickup_reached: 'in_transit',
  in_transit: 'delivered',
  delivered: 'completed',
}
function TripCard({ trip, onUpdateStatus, updateStatusLoading }) {
  const { t } = useTranslation()
  const [isTracking, setIsTracking] = useState(false)
  const [trackingConnected, setTrackingConnected] = useState(false)
  const [currentLocation, setCurrentLocation] = useState(null)
  const wsRef = useRef(null)
  const watchIdRef = useRef(null)
  const queryClient = useQueryClient()

  // Compute status class
  let statusClassName = 'bg-gray-50 text-gray-700 border-gray-200'
  if (trip.status === 'completed') {
    statusClassName = 'bg-green-50 text-green-700 border-green-200'
  } else if (trip.status === 'in_transit') {
    statusClassName = 'bg-blue-50 text-blue-700 border-blue-200'
  } else if (trip.status === 'assigned') {
    statusClassName = 'bg-yellow-50 text-yellow-700 border-yellow-200'
  }

  const progressWidth = `${(statusOrder.indexOf(trip.status) / (statusOrder.length - 2)) * 100}%`
  const next = nextStatus[trip.status]
  const canUpdate = !!next && trip.status !== 'completed' && trip.status !== 'cancelled'

  const startTrackingMutation = useMutation({
    mutationFn: (bookingId) => trackingAPI.startSession(bookingId),
    onSuccess: () => {
      toast.success(t('driver.trips.trackingStarted'))
      setIsTracking(true)
    },
    onError: (err) => {
      toast.error(err.response?.data?.error?.message || t('driver.trips.trackingFailed'))
    }
  })

  const connectWebSocket = useCallback((bookingId) => {
    const token = localStorage.getItem('access_token')
    if (!token) return

    const ws = new WebSocket(`${WS_BASE}/ws/tracking/${bookingId}/?token=${token}`)
    wsRef.current = ws

    ws.onopen = () => {
      setTrackingConnected(true)
    }

    ws.onclose = () => {
      setTrackingConnected(false)
    }

    ws.onerror = () => {
      console.error('WebSocket error')
    }
  }, [])

  const handleStartTracking = async () => {
    // Live tracking is keyed by booking id (the customer joins the same group);
    // trip.id ≠ booking id, so use the booking id here.
    await startTrackingMutation.mutateAsync(trip.booking)
    connectWebSocket(trip.booking)
    startGeolocation()
  }

  const startGeolocation = () => {
    if (!navigator.geolocation) {
      toast.error(t('driver.trips.geoUnsupported'))
      return
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, speed } = position.coords
        setCurrentLocation({ lat: latitude, lng: longitude, speed: speed ? speed * 3.6 : 0 })

        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({
            type: 'location_update',
            latitude,
            longitude,
            speed: speed ? speed * 3.6 : 0,
            heading: position.coords.heading || 0
          }))
        }
      },
      (error) => {
        console.error('Geolocation error:', error)
        toast.error(t('driver.trips.locationFailed'))
      },
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
    )
  }

  useEffect(() => {
    return () => {
      if (watchIdRef.current) {
        navigator.geolocation.clearWatch(watchIdRef.current)
      }
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [])

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <Truck size={16} className="text-orange-500" />
            <span className="font-semibold text-gray-900">{trip.vehicle_name}</span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">{trip.booking_number} · {trip.customer_name}</p>
        </div>
        <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${statusClassName}`}>
          {t(`status.${trip.status}`, { defaultValue: trip.status.replace(/_/g, ' ') })}
        </span>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 text-sm text-gray-600 mb-4">
        <div className="flex items-start gap-2">
          <MapPin size={14} className="text-green-500 flex-shrink-0 mt-0.5" />
          <span className="truncate">{trip.pickup_address}</span>
        </div>
        <div className="flex items-start gap-2">
          <MapPin size={14} className="text-red-500 flex-shrink-0 mt-0.5" />
          <span className="truncate">{trip.drop_address}</span>
        </div>
        <div className="flex items-center gap-2">
          <Calendar size={14} className="text-gray-400" />
          {trip.pickup_date ? new Date(trip.pickup_date).toLocaleDateString('en-IN') : 'TBD'}
        </div>
        <div className="font-medium text-gray-900">
          {t('driver.trips.earnings')}: ₹{Number(trip.driver_earnings || 0).toLocaleString('en-IN')}
        </div>
      </div>

      {/* Progress bar */}
      <div className="relative mb-4">
        <div className="flex items-center justify-between mb-1">
          {statusOrder.slice(0, -1).map((s, i) => {
            const idx = statusOrder.indexOf(trip.status)
            let dotClassName = 'w-5 h-5 rounded-full flex items-center justify-center border-2 '
            if (i <= idx - 1) {
              dotClassName += 'bg-green-500 border-green-500'
            } else if (i === idx) {
              dotClassName += 'bg-orange-500 border-orange-500'
            } else {
              dotClassName += 'bg-white border-gray-200'
            }
            return (
              <div key={s} className={dotClassName}>
                {i <= idx - 1 && <CheckCircle size={10} className="text-white" />}
              </div>
            )
          })}
        </div>
        <div className="h-0.5 bg-gray-100 absolute top-2.5 left-2.5 right-2.5 -z-10">
          <div className="h-full bg-orange-400 transition-all" style={{ width: progressWidth }} />
        </div>
      </div>

      {/* Tracking Section */}
      {['started', 'in_transit', 'pickup_reached'].includes(trip.status) && (
        <div className="mb-4">
          {!isTracking && (
            <button onClick={handleStartTracking} disabled={startTrackingMutation.isPending} className="w-full flex items-center justify-center gap-2 py-3 bg-blue-500 text-white rounded-xl text-sm font-medium hover:bg-blue-600 disabled:opacity-50 mb-3">
              {startTrackingMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Navigation size={14} />}
              {t('driver.trips.startTracking')}
            </button>
          )}

          {isTracking && (
            <div className="bg-gray-50 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Wifi size={14} className={trackingConnected ? 'text-green-500' : 'text-gray-400'} />
                  {trackingConnected ? t('driver.trips.live') : t('driver.trips.connecting')}
                </span>
                <Link to={`/tracking/${trip.booking}`} className="text-xs text-orange-500 font-medium hover:text-orange-600">
                  {t('driver.trips.viewTracking')}
                </Link>
              </div>

              {currentLocation ? (
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-gray-500">{t('driver.trips.latitude')}</span>
                    <span className="font-mono text-gray-700">{currentLocation.lat.toFixed(6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">{t('driver.trips.longitude')}</span>
                    <span className="font-mono text-gray-700">{currentLocation.lng.toFixed(6)}</span>
                  </div>
                  {currentLocation.speed && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">{t('driver.trips.speed')}</span>
                      <span className="text-gray-700">{currentLocation.speed.toFixed(1)} km/h</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-gray-400">{t('driver.trips.gettingLocation')}</p>
              )}
            </div>
          )}
        </div>
      )}

      {canUpdate && (
        <button onClick={() => onUpdateStatus(trip.id, next)} disabled={updateStatusLoading} className="w-full btn-primary flex items-center justify-center gap-2 py-3 text-sm">
          {updateStatusLoading ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />}
          {t(`driver.trips.actions.${trip.status}`, { defaultValue: '' })}
        </button>
      )}
      {trip.status === 'completed' && (
        <div className="text-center text-sm text-green-600 font-medium flex items-center justify-center gap-2">
          <CheckCircle size={16} /> {t('driver.trips.tripCompleted')}
        </div>
      )}
    </motion.div>
  )
}

export default function DriverTrips() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState('')
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['driver-trips'],
    queryFn: () => driverAPI.getTrips(),
    refetchInterval: 30000,
  })
  const trips = data?.data?.data?.results || data?.data?.data || []
  const filtered = filter ? trips.filter((t) => t.status === filter) : trips

  const updateMutation = useMutation({
    mutationFn: ({ id, status }) => driverAPI.updateTripStatus(id, { status }),
    onSuccess: () => {
      toast.success(t('driver.trips.statusUpdated'))
      queryClient.invalidateQueries(['driver-trips'])
      queryClient.invalidateQueries(['driver-dashboard'])
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('driver.trips.updateFailed')),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('driver.trips.title')}</h1>
          <p className="text-gray-500 text-sm">{t('driver.trips.count', { count: filtered.length })}</p>
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white">
          <option value="">{t('driver.trips.allTrips')}</option>
          {statusOrder.map((s) => <option key={s} value={s}>{t(`status.${s}`, { defaultValue: s.replace(/_/g, ' ') })}</option>)}
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-40 skeleton rounded-2xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-24 bg-white rounded-2xl border border-gray-100">
          <div className="text-4xl mb-3">🗺️</div>
          <p className="font-medium text-gray-900">{t('driver.trips.noTrips')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              onUpdateStatus={(id, status) => updateMutation.mutate({ id, status })}
              updateStatusLoading={updateMutation.isPending}
            />
          ))}
        </div>
      )}
    </div>
  )
}
