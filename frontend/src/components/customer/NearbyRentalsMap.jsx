import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  MapPin, Search, RefreshCw, ExternalLink, X,
  AlertCircle, Loader2, Navigation, Map
} from 'lucide-react'

const CHIPS = [
  { label: 'Commercial Vehicle', emoji: '🚚', query: 'commercial vehicle rental' },
  { label: 'Truck Rental',       emoji: '🚛', query: 'truck rental' },
  { label: 'Tempo Traveller',    emoji: '🚐', query: 'tempo traveller rental' },
  { label: 'Pickup Rental',      emoji: '🚜', query: 'pickup truck rental' },
  { label: 'Bus Rental',         emoji: '🚌', query: 'bus rental' },
  { label: 'Car Rental',         emoji: '🚗', query: 'car rental' },
]

const DEFAULT_QUERY = 'Commercial Vehicle Rental Near Me'

function buildEmbedUrl(query, coords) {
  const q = encodeURIComponent(query)
  if (coords) {
    return `https://maps.google.com/maps?q=${q}&ll=${coords.lat},${coords.lng}&z=14&output=embed`
  }
  return `https://maps.google.com/maps?q=${q}&output=embed`
}

function buildOpenUrl(query, coords) {
  const q = encodeURIComponent(query)
  if (coords) {
    return `https://www.google.com/maps/search/${q}/@${coords.lat},${coords.lng},14z`
  }
  return `https://www.google.com/maps/search/${q}`
}

export default function NearbyRentalsMap() {
  const [coords, setCoords]           = useState(null)
  const [geoStatus, setGeoStatus]     = useState('idle') // idle | loading | success | denied | unsupported
  const [searchInput, setSearchInput] = useState(DEFAULT_QUERY)
  const [activeQuery, setActiveQuery] = useState(DEFAULT_QUERY)
  const [iframeKey, setIframeKey]     = useState(0)
  const [mapLoading, setMapLoading]   = useState(true)
  const [activeChip, setActiveChip]   = useState(null)
  const inputRef = useRef(null)

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoStatus('unsupported')
      return
    }
    setGeoStatus('loading')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setGeoStatus('success')
      },
      () => setGeoStatus('denied'),
      { timeout: 10000, enableHighAccuracy: true }
    )
  }, [])

  useEffect(() => { requestLocation() }, [requestLocation])

  const triggerSearch = useCallback((query = searchInput) => {
    setActiveQuery(query)
    setMapLoading(true)
    setIframeKey((k) => k + 1)
  }, [searchInput])

  const handleChip = (chip) => {
    const q = `${chip.query} near me`
    setSearchInput(q)
    setActiveChip(chip.label)
    triggerSearch(q)
  }

  const clearInput = () => {
    setSearchInput('')
    setActiveChip(null)
    inputRef.current?.focus()
  }

  const handleRefresh = () => {
    triggerSearch(activeQuery)
  }

  const embedSrc = buildEmbedUrl(activeQuery, coords)
  const openUrl  = buildOpenUrl(activeQuery, coords)

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
    >
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="px-5 pt-5 pb-4 sm:px-6 sm:pt-6 border-b border-gray-50">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
              <Map size={20} className="text-blue-600" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-gray-900 text-base sm:text-lg leading-tight">
                Commercial Vehicle Rental Near You
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                Discover verified providers around your current location
              </p>
            </div>
          </div>

          {/* Location status pill */}
          <LocationPill status={geoStatus} onRetry={requestLocation} />
        </div>

        {/* ── Search bar ─────────────────────────────────────────── */}
        <div className="mt-4 flex gap-2">
          <div className="flex-1 relative">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
              ref={inputRef}
              type="text"
              value={searchInput}
              onChange={(e) => { setSearchInput(e.target.value); setActiveChip(null) }}
              onKeyDown={(e) => e.key === 'Enter' && triggerSearch()}
              placeholder="Search commercial vehicle rentals..."
              className="w-full h-12 pl-10 pr-10 rounded-xl border border-gray-200 bg-gray-50
                         text-sm text-gray-900 placeholder-gray-400
                         focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400
                         hover:border-gray-300 transition-colors"
            />
            {searchInput && (
              <button
                onClick={clearInput}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600
                           w-5 h-5 flex items-center justify-center rounded-full hover:bg-gray-200 transition-colors"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Desktop buttons inline with search */}
          <button
            onClick={handleRefresh}
            title="Refresh results"
            className="hidden sm:flex items-center gap-2 h-12 px-4 rounded-xl border border-gray-200
                       text-sm font-medium text-gray-600 bg-gray-50
                       hover:bg-gray-100 hover:border-gray-300 active:scale-95 transition-all"
          >
            <RefreshCw size={15} />
            <span className="hidden md:inline">Refresh</span>
          </button>

          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open in Google Maps"
            className="hidden sm:flex items-center gap-2 h-12 px-4 rounded-xl
                       bg-blue-600 hover:bg-blue-700 active:scale-95 transition-all
                       text-white text-sm font-medium shadow-sm shadow-blue-500/20"
          >
            <ExternalLink size={15} />
            <span className="hidden md:inline">Open Maps</span>
          </a>
        </div>

        {/* ── Quick-search chips ──────────────────────────────────── */}
        <div className="mt-3 -mx-5 sm:-mx-6 px-5 sm:px-6 overflow-x-auto">
          <div className="flex gap-2 pb-1" style={{ scrollbarWidth: 'none' }}>
            {CHIPS.map((chip) => (
              <button
                key={chip.label}
                onClick={() => handleChip(chip)}
                className={`flex items-center gap-1.5 h-9 px-3.5 rounded-full border text-sm font-medium
                            whitespace-nowrap flex-shrink-0 transition-all active:scale-95
                            ${activeChip === chip.label
                              ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                              : 'bg-white border-gray-200 text-gray-600 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50'
                            }`}
              >
                <span className="text-base leading-none">{chip.emoji}</span>
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Map area ───────────────────────────────────────────────── */}
      <div className="relative px-4 pt-4 pb-0 sm:px-5 sm:pt-5">
        {/* Permission / status overlays */}
        <AnimatePresence mode="wait">
          {geoStatus === 'denied' && (
            <StatusOverlay key="denied" icon={AlertCircle} color="amber" title="Location access denied">
              <p className="text-sm text-amber-700 text-center">
                The map will show general results. Enable location in browser settings for nearby results.
              </p>
              <button
                onClick={requestLocation}
                className="mt-3 flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700
                           text-white text-sm font-medium transition-colors"
              >
                <Navigation size={14} /> Try Again
              </button>
            </StatusOverlay>
          )}
        </AnimatePresence>

        {/* Map loading shimmer */}
        <AnimatePresence>
          {mapLoading && (
            <motion.div
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="absolute inset-4 sm:inset-5 rounded-2xl bg-gray-100 flex flex-col
                         items-center justify-center z-10 pointer-events-none overflow-hidden"
              style={{ bottom: 0 }}
            >
              <div className="skeleton-shimmer absolute inset-0 rounded-2xl" />
              <div className="relative flex flex-col items-center gap-3">
                <Loader2 size={28} className="text-blue-500 animate-spin" />
                <p className="text-sm text-gray-500 font-medium">Loading map…</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* The iframe */}
        <div
          className="relative w-full overflow-hidden rounded-2xl border border-gray-200
                     shadow-[0_4px_24px_rgba(0,0,0,0.07)]"
          style={{ height: 'clamp(350px, 50vw, 600px)' }}
        >
          <iframe
            key={iframeKey}
            src={embedSrc}
            title="Commercial Vehicle Rental Near Me"
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            onLoad={() => setMapLoading(false)}
            className="block"
          />
        </div>
      </div>

      {/* ── Footer actions ─────────────────────────────────────────── */}
      <div className="px-4 pt-4 pb-5 sm:px-5 sm:pb-6">
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            onClick={requestLocation}
            className="flex items-center justify-center gap-2 h-11 px-4 flex-1 sm:flex-none rounded-xl
                       border border-gray-200 bg-gray-50 text-sm font-medium text-gray-700
                       hover:bg-gray-100 hover:border-gray-300 active:scale-95 transition-all"
          >
            <Navigation size={15} className="text-blue-500" />
            Use My Location
          </button>

          <button
            onClick={handleRefresh}
            className="flex items-center justify-center gap-2 h-11 px-4 flex-1 sm:flex-none rounded-xl
                       border border-gray-200 bg-gray-50 text-sm font-medium text-gray-700
                       hover:bg-gray-100 hover:border-gray-300 active:scale-95 transition-all sm:hidden"
          >
            <RefreshCw size={15} className="text-green-500" />
            Refresh Results
          </button>

          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 h-11 px-5 flex-1 sm:flex-none sm:ml-auto rounded-xl
                       bg-blue-600 hover:bg-blue-700 active:scale-95 transition-all
                       text-white text-sm font-medium shadow-sm shadow-blue-500/25 sm:hidden"
          >
            <ExternalLink size={15} />
            Open in Google Maps
          </a>
        </div>

        {coords && (
          <p className="mt-3 text-xs text-gray-400 text-center sm:text-left">
            📍 Showing results near {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
          </p>
        )}
      </div>
    </motion.div>
  )
}

/* ── Sub-components ───────────────────────────────────────────────── */

function LocationPill({ status, onRetry }) {
  if (status === 'idle' || status === 'loading') {
    return (
      <div className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full
                      bg-gray-100 text-gray-500 text-xs font-medium">
        <Loader2 size={11} className="animate-spin" />
        <span className="hidden sm:inline">Locating…</span>
      </div>
    )
  }
  if (status === 'success') {
    return (
      <div className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full
                      bg-green-50 text-green-700 text-xs font-medium border border-green-200">
        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
        <span className="hidden sm:inline">Live location</span>
      </div>
    )
  }
  if (status === 'denied') {
    return (
      <button
        onClick={onRetry}
        className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full
                   bg-amber-50 text-amber-700 text-xs font-medium border border-amber-200
                   hover:bg-amber-100 transition-colors"
      >
        <AlertCircle size={11} />
        <span className="hidden sm:inline">Allow location</span>
      </button>
    )
  }
  return null
}

function StatusOverlay({ icon: Icon, color, title, children }) {
  const colors = {
    amber: 'bg-amber-50 border-amber-200 text-amber-800',
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className={`mb-4 flex flex-col items-center gap-2 p-4 rounded-2xl border ${colors[color]}`}
    >
      <Icon size={20} className={`text-${color}-500`} />
      <p className="text-sm font-semibold">{title}</p>
      {children}
    </motion.div>
  )
}
