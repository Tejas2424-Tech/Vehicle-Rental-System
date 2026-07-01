import { useEffect, useRef } from 'react'
import { APIProvider, Map, AdvancedMarker, useMap, useMapsLibrary } from '@vis.gl/react-google-maps'
import { motion } from 'framer-motion'
import { MapPin, Truck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { GOOGLE_MAPS_API_KEY, DEFAULT_MAP_CENTER } from '@/constants'

// AdvancedMarker requires a Map ID. An arbitrary id renders with Google's
// default styling; set VITE_GOOGLE_MAPS_MAP_ID to a cloud-configured style.
const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'fleetora_tracking_map'

/**
 * Placeholder shown when no Google Maps API key is configured. Mirrors the
 * previous in-page placeholder so the page stays usable without a key.
 */
function MapFallback({ location }) {
  const { t } = useTranslation()
  return (
    <div className="w-full h-full bg-gradient-to-br from-blue-50 to-teal-50 flex flex-col items-center justify-center relative overflow-hidden">
      <div className="absolute inset-0 opacity-10"
        style={{ backgroundImage: 'linear-gradient(#64748b 1px, transparent 1px), linear-gradient(90deg, #64748b 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

      {location ? (
        <motion.div animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 2, repeat: Infinity }}
          className="relative z-10 flex flex-col items-center">
          <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center shadow-lg shadow-orange-500/40">
            <Truck size={22} className="text-white" />
          </div>
          <div className="mt-2 bg-white rounded-xl px-3 py-1.5 shadow text-xs font-medium text-gray-900">
            {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
          </div>
          <div className="mt-1 text-xs text-gray-500">{location.speed ? `${location.speed} km/h` : t('tracking.stationary')}</div>
        </motion.div>
      ) : (
        <div className="text-center text-gray-400">
          <MapPin size={40} className="mx-auto mb-2 text-gray-300" />
          <p className="text-sm">{t('tracking.waitingGps')}</p>
        </div>
      )}

      <p className="absolute bottom-3 right-3 text-xs text-gray-400">
        {t('tracking.addApiKey')}
      </p>
    </div>
  )
}

/**
 * Draws the traveled path as an orange polyline and keeps the camera centered
 * on the latest vehicle position. Imperative because @vis.gl exposes no
 * declarative <Polyline>; we manage one google.maps.Polyline instance.
 */
function RouteOverlay({ location, history }) {
  const map = useMap()
  const mapsLib = useMapsLibrary('maps')
  const polylineRef = useRef(null)

  // Create the polyline once the maps library + map are ready.
  useEffect(() => {
    if (!map || !mapsLib) return undefined
    polylineRef.current = new mapsLib.Polyline({
      geodesic: true,
      strokeColor: '#f97316',
      strokeOpacity: 0.9,
      strokeWeight: 4,
    })
    polylineRef.current.setMap(map)
    return () => {
      polylineRef.current?.setMap(null)
      polylineRef.current = null
    }
  }, [map, mapsLib])

  // Update the drawn path as new history points arrive.
  useEffect(() => {
    if (!polylineRef.current) return
    polylineRef.current.setPath(history.map((h) => ({ lat: h.lat, lng: h.lng })))
  }, [history])

  // Follow the vehicle.
  useEffect(() => {
    if (map && location) map.panTo({ lat: location.lat, lng: location.lng })
  }, [map, location])

  return null
}

function VehicleMarker({ location }) {
  if (!location) return null
  return (
    <AdvancedMarker position={{ lat: location.lat, lng: location.lng }} title="Vehicle">
      <div
        className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center shadow-lg shadow-orange-500/40 ring-4 ring-orange-500/20"
        style={{ transform: location.heading ? `rotate(${location.heading}deg)` : undefined }}
      >
        <Truck size={18} className="text-white" />
      </div>
    </AdvancedMarker>
  )
}

/**
 * Live tracking map. Renders an interactive Google Map with a vehicle marker
 * and traveled route when an API key is configured, otherwise a placeholder.
 */
export default function LiveMap({ location, history = [] }) {
  if (!GOOGLE_MAPS_API_KEY) return <MapFallback location={location} />

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
      <Map
        mapId={MAP_ID}
        defaultCenter={location ? { lat: location.lat, lng: location.lng } : DEFAULT_MAP_CENTER}
        defaultZoom={location ? 15 : 5}
        gestureHandling="greedy"
        disableDefaultUI={false}
        clickableIcons={false}
        style={{ width: '100%', height: '100%' }}
      >
        <VehicleMarker location={location} />
        <RouteOverlay location={location} history={history} />
      </Map>
    </APIProvider>
  )
}
