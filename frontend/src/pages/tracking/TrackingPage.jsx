import { useEffect, useRef, useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { MapPin, Wifi, WifiOff, Navigation, Clock, Truck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { bookingAPI } from '@/services/api'
import { useAuth } from '@/context/AuthContext'
import LiveMap from '@/components/tracking/LiveMap'

const WS_BASE = import.meta.env.VITE_WS_URL || 'ws://localhost:8000'

function ConnectionBadge({ connected }) {
  const { t } = useTranslation()
  return (
    <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-full ${connected ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
      {connected ? <Wifi size={12} /> : <WifiOff size={12} />}
      {connected ? t('tracking.live') : t('tracking.disconnected')}
    </div>
  )
}

export default function TrackingPage() {
  const { t } = useTranslation()
  const { bookingId } = useParams()
  const { user } = useAuth()
  const wsRef = useRef(null)
  const [connected, setConnected] = useState(false)
  const [location, setLocation] = useState(null)
  const [history, setHistory] = useState([])
  const [lastUpdate, setLastUpdate] = useState(null)

  const { data: bookingData } = useQuery({
    queryKey: ['booking', bookingId],
    queryFn: () => bookingAPI.get(bookingId),
    enabled: !!bookingId,
  })
  const booking = bookingData?.data?.data

  const connectWS = useCallback(() => {
    const token = localStorage.getItem('access_token')
    if (!token || !bookingId) return

    const ws = new WebSocket(`${WS_BASE}/ws/tracking/${bookingId}/?token=${token}`)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
    }

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data)
        if (msg.type === 'location_update') {
          const loc = { lat: msg.latitude, lng: msg.longitude, speed: msg.speed, heading: msg.heading }
          setLocation(loc)
          setLastUpdate(new Date())
          setHistory((h) => [...h.slice(-49), { ...loc, timestamp: new Date().toISOString() }])
        }
      } catch (_) {}
    }

    ws.onclose = () => {
      setConnected(false)
      // Reconnect after 5s
      setTimeout(() => {
        if (wsRef.current?.readyState === WebSocket.CLOSED) connectWS()
      }, 5000)
    }

    ws.onerror = () => ws.close()
  }, [bookingId])

  useEffect(() => {
    connectWS()
    return () => wsRef.current?.close()
  }, [connectWS])

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('tracking.title')}</h1>
          {booking && <p className="text-gray-500 text-sm mt-0.5">{t('tracking.bookingNo', { number: booking.booking_number })}</p>}
        </div>
        <ConnectionBadge connected={connected} />
      </div>

      <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0">
        {/* Map */}
        <div className="flex-1 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden" style={{ minHeight: '60vh' }}>
          <LiveMap location={location} history={history} />
        </div>

        {/* Side panel */}
        <div className="w-full lg:w-72 flex-shrink-0 space-y-4">
          {/* Vehicle info */}
          {booking && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center">
                  <Truck size={18} className="text-orange-600" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900 text-sm">{booking.vehicle_detail?.name}</p>
                  <p className="text-xs text-gray-400">{booking.assigned_driver_name || t('tracking.driverNotAssigned')}</p>
                </div>
              </div>
              <div className="space-y-1.5 text-xs text-gray-500">
                <div className="flex justify-between">
                  <span>{t('tracking.pickup')}</span>
                  <span className="text-gray-700 font-medium truncate ml-2 max-w-36">{booking.pickup_address}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('tracking.drop')}</span>
                  <span className="text-gray-700 font-medium truncate ml-2 max-w-36">{booking.drop_address || '—'}</span>
                </div>
              </div>
            </div>
          )}

          {/* Current position */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <h3 className="font-semibold text-gray-900 text-sm mb-3 flex items-center gap-2">
              <Navigation size={14} className="text-orange-500" /> {t('tracking.currentPosition')}
            </h3>
            {location ? (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">{t('tracking.latitude')}</span>
                  <span className="font-mono text-gray-900">{location.lat.toFixed(6)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">{t('tracking.longitude')}</span>
                  <span className="font-mono text-gray-900">{location.lng.toFixed(6)}</span>
                </div>
                {location.speed !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">{t('tracking.speed')}</span>
                    <span className="font-medium text-gray-900">{location.speed} km/h</span>
                  </div>
                )}
                {location.heading !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">{t('tracking.heading')}</span>
                    <span className="font-medium text-gray-900">{location.heading}°</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-400 text-center py-4">{t('tracking.noGps')}</p>
            )}
            {lastUpdate && (
              <p className="text-xs text-gray-400 mt-3 flex items-center gap-1">
                <Clock size={10} /> {t('tracking.updated', { time: lastUpdate.toLocaleTimeString('en-IN') })}
              </p>
            )}
          </div>

          {/* Location history */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex-1">
            <h3 className="font-semibold text-gray-900 text-sm mb-3 flex items-center gap-2">
              <MapPin size={14} className="text-orange-500" /> {t('tracking.locationHistory')}
            </h3>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {history.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">{t('tracking.noHistory')}</p>
              ) : (
                [...history].reverse().map((h, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    <div className="w-1.5 h-1.5 bg-orange-400 rounded-full flex-shrink-0" />
                    <span className="font-mono text-gray-600">{h.lat.toFixed(4)}, {h.lng.toFixed(4)}</span>
                    <span className="text-gray-400 ml-auto">{new Date(h.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
