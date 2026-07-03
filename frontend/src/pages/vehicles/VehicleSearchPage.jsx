import { useState, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, SlidersHorizontal, MapPin, Star, Truck, X, Grid3X3, List } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { vehicleAPI } from '@/services/api'
import { VEHICLE_CATEGORIES } from '@/constants'

function PriceTag({ price }) {
  const { t } = useTranslation()
  return (
    <span className="text-orange-600 font-bold text-base">
      ₹{Number(price).toLocaleString('en-IN')}
      <span className="text-xs text-gray-400 font-normal">{t('vehicles.perDay')}</span>
    </span>
  )
}

function VehicleCard({ vehicle, view }) {
  const { t } = useTranslation()
  const [imgError, setImgError] = useState(false)
  const showImage = vehicle.primary_image && !imgError

  if (view === 'list') {
    return (
      <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex gap-4 card-hover">
        <div className="w-28 h-24 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
          {showImage
            ? <img src={vehicle.primary_image} alt={vehicle.name} className="w-full h-full object-cover" loading="lazy" onError={() => setImgError(true)} />
            : <div className="w-full h-full flex items-center justify-center"><Truck size={24} className="text-gray-400" /></div>
          }
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold text-gray-900">{vehicle.name}</h3>
              <p className="text-xs text-gray-500 capitalize">{t(`vehicleCategory.${vehicle.category}`, { defaultValue: vehicle.category?.replace(/_/g, ' ') })} · {vehicle.year}</p>
            </div>
            <PriceTag price={vehicle.price_per_day} />
          </div>
          <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
            <span className="flex items-center gap-1"><MapPin size={11} />{vehicle.location_city}</span>
            {vehicle.rating > 0 && (
              <span className="flex items-center gap-1"><Star size={11} className="fill-yellow-400 text-yellow-400" />{vehicle.rating}</span>
            )}
            {vehicle.capacity_tons && <span>{t('vehicles.mtCapacity', { tons: vehicle.capacity_tons })}</span>}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Link to={`/vehicles/${vehicle.id}`}
              className="px-4 py-1.5 bg-orange-500 text-white text-xs rounded-lg font-medium hover:bg-orange-600 transition-colors">
              {t('vehicles.viewDetails')}
            </Link>
            {vehicle.driver_available && (
              <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-lg">{t('vehicles.driverAvailable')}</span>
            )}
          </div>
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden card-hover">
      <div className="relative h-48 bg-gray-100">
        {showImage
          ? <img src={vehicle.primary_image} alt={vehicle.name} className="w-full h-full object-cover" loading="lazy" onError={() => setImgError(true)} />
          : <div className="w-full h-full flex items-center justify-center"><Truck size={36} className="text-gray-300" /></div>
        }
        {vehicle.driver_available && (
          <span className="absolute top-3 left-3 text-[11px] bg-green-500 text-white px-2 py-0.5 rounded-full font-medium">
            {t('vehicles.driverAvailable')}
          </span>
        )}
        <div className="absolute top-3 right-3 text-[11px] bg-black/50 text-white px-2 py-0.5 rounded-full capitalize">
          {t(`vehicleCategory.${vehicle.category}`, { defaultValue: vehicle.category?.replace(/_/g, ' ') })}
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <h3 className="font-semibold text-gray-900 text-sm">{vehicle.name}</h3>
            <div className="flex items-center gap-1 text-xs text-gray-400 mt-0.5">
              <MapPin size={10} />{vehicle.location_city} · {vehicle.year}
            </div>
          </div>
          {vehicle.rating > 0 && (
            <div className="flex items-center gap-1 text-xs text-gray-600">
              <Star size={11} className="fill-yellow-400 text-yellow-400" />
              {vehicle.rating}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between mt-3">
          <PriceTag price={vehicle.price_per_day} />
          <Link to={`/vehicles/${vehicle.id}`}
            className="px-4 py-1.5 bg-orange-500 text-white text-xs rounded-lg font-medium hover:bg-orange-600 transition-colors">
            {t('vehicles.view')}
          </Link>
        </div>
      </div>
    </motion.div>
  )
}

function FilterSidebar({ filters, onChange, onReset }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-900">{t('vehicles.filters')}</h3>
        <button onClick={onReset} className="text-xs text-orange-500 hover:text-orange-600 font-medium">{t('vehicles.resetAll')}</button>
      </div>

      <div>
        <p className="text-sm font-medium text-gray-700 mb-2">{t('vehicles.category')}</p>
        <div className="space-y-1.5">
          {VEHICLE_CATEGORIES.map((cat) => (
            <label key={cat.value} className="flex items-center gap-2 cursor-pointer text-sm text-gray-600 hover:text-gray-900">
              <input type="radio" name="category" value={cat.value}
                checked={filters.category === cat.value}
                onChange={() => onChange('category', cat.value)}
                className="accent-orange-500" />
              <span>{cat.icon} {t(`vehicleCategory.${cat.value}`, { defaultValue: cat.label })}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-gray-700 mb-2">{t('vehicles.priceRange')}</p>
        <div className="flex gap-2">
          <input type="number" placeholder={t('vehicles.minPrice')} value={filters.min_price}
            onChange={(e) => onChange('min_price', e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none" />
          <input type="number" placeholder={t('vehicles.maxPrice')} value={filters.max_price}
            onChange={(e) => onChange('max_price', e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none" />
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-gray-700 mb-2">{t('vehicles.availability')}</p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-gray-500 mb-1 block">{t('vehicles.from')}</label>
            <input type="date" value={filters.start_date}
              onChange={(e) => onChange('start_date', e.target.value)}
              className="w-full px-2 py-2 rounded-lg border border-gray-200 text-xs focus:outline-none" />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">{t('vehicles.to')}</label>
            <input type="date" value={filters.end_date}
              onChange={(e) => onChange('end_date', e.target.value)}
              className="w-full px-2 py-2 rounded-lg border border-gray-200 text-xs focus:outline-none" />
          </div>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-gray-700 mb-2">{t('vehicles.city')}</p>
        <input type="text" placeholder={t('vehicles.enterCity')} value={filters.city}
          onChange={(e) => onChange('city', e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none" />
      </div>

      <div>
        <p className="text-sm font-medium text-gray-700 mb-2">{t('vehicles.driver')}</p>
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input type="checkbox" checked={filters.driver_available === 'true'}
            onChange={(e) => onChange('driver_available', e.target.checked ? 'true' : '')}
            className="accent-orange-500" />
          {t('vehicles.driverAvailableCheck')}
        </label>
      </div>

      <div>
        <p className="text-sm font-medium text-gray-700 mb-2">{t('vehicles.fuelType')}</p>
        {['diesel', 'petrol', 'electric', 'cng'].map((f) => (
          <label key={f} className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer mb-1.5">
            <input type="radio" name="fuel" value={f}
              checked={filters.fuel_type === f}
              onChange={() => onChange('fuel_type', f)}
              className="accent-orange-500" />
            {t(`fuelType.${f}`, { defaultValue: f })}
          </label>
        ))}
      </div>
    </div>
  )
}

const DEFAULT_FILTERS = {
  category: '', min_price: '', max_price: '', start_date: '', end_date: '',
  city: '', driver_available: '', fuel_type: '',
}

export default function VehicleSearchPage() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [view, setView] = useState('grid')
  const [page, setPage] = useState(1)
  const [showFilters, setShowFilters] = useState(false)

  const queryParams = {
    search: search || undefined,
    page,
    ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '')),
  }

  const { data, isLoading } = useQuery({
    queryKey: ['vehicles', queryParams],
    queryFn: () => vehicleAPI.list(queryParams),
    keepPreviousData: true,
  })
  const vehicles = data?.data?.data?.results || []
  const count = data?.data?.data?.count || 0
  const totalPages = Math.ceil(count / 12)

  const updateFilter = useCallback((key, value) => {
    setFilters((f) => ({ ...f, [key]: value }))
    setPage(1)
  }, [])

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS)
    setPage(1)
  }

  const activeFilterCount = Object.values(filters).filter(Boolean).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('vehicles.title')}</h1>
          <p className="text-gray-500 mt-1">{t('vehicles.subtitle')}</p>
        </div>
      </div>

      {/* Search Header */}
      <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-xl">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="search" value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder={t('vehicles.searchPlaceholder')}
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30" />
          </div>
          <button onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-colors ${showFilters ? 'bg-orange-50 border-orange-200 text-orange-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
            <SlidersHorizontal size={16} />
            {t('vehicles.filters')}
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 bg-orange-500 text-white text-xs rounded-full flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
          <div className="flex border border-gray-200 rounded-xl overflow-hidden">
            <button onClick={() => setView('grid')}
              className={`p-3 ${view === 'grid' ? 'bg-orange-50 text-orange-600' : 'text-gray-400 hover:bg-gray-50'}`}>
              <Grid3X3 size={16} />
            </button>
            <button onClick={() => setView('list')}
              className={`p-3 ${view === 'list' ? 'bg-orange-50 text-orange-600' : 'text-gray-400 hover:bg-gray-50'}`}>
              <List size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex gap-8">
        {/* Sidebar */}
        <AnimatePresence>
          {showFilters && (
            <motion.aside
              initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="w-64 flex-shrink-0 hidden lg:block">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sticky top-24">
                <FilterSidebar filters={filters} onChange={updateFilter} onReset={resetFilters} />
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Results */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-6">
            <p className="text-sm text-gray-500">
              {isLoading ? t('vehicles.loading') : t('vehicles.found', { count })}
            </p>
          </div>

          {isLoading ? (
            <div className={`grid gap-4 ${view === 'grid' ? 'sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'}`}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className={`skeleton rounded-2xl ${view === 'grid' ? 'h-64' : 'h-28'}`} />
              ))}
            </div>
          ) : vehicles.length === 0 ? (
            <div className="text-center py-24 bg-white rounded-2xl border border-gray-100">
              <div className="text-5xl mb-4">🚛</div>
              <h3 className="font-heading font-semibold text-gray-900 mb-2">{t('vehicles.noVehicles')}</h3>
              <p className="text-gray-500 text-sm mb-4">{t('vehicles.noVehiclesDesc')}</p>
              <button onClick={resetFilters} className="btn-outline px-6 py-2.5 text-sm">{t('vehicles.clearFilters')}</button>
            </div>
          ) : (
            <>
              <div className={`grid gap-4 ${view === 'grid' ? 'sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1'}`}>
                {vehicles.map((v) => <VehicleCard key={v.id} vehicle={v} view={view} />)}
              </div>
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-8">
                  <button onClick={() => setPage((p) => p - 1)} disabled={page === 1}
                    className="px-5 py-2.5 text-sm rounded-xl border border-gray-200 disabled:opacity-40 hover:bg-gray-50 font-medium">
                    {t('pagination.previous')}
                  </button>
                  <div className="flex gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
                      const p = page <= 3 ? i + 1 : page - 2 + i
                      if (p > totalPages) return null
                      return (
                        <button key={p} onClick={() => setPage(p)}
                          className={`w-10 h-10 text-sm rounded-xl font-medium transition-colors ${p === page ? 'bg-orange-500 text-white' : 'border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                          {p}
                        </button>
                      )
                    })}
                  </div>
                  <button onClick={() => setPage((p) => p + 1)} disabled={page === totalPages}
                    className="px-5 py-2.5 text-sm rounded-xl border border-gray-200 disabled:opacity-40 hover:bg-gray-50 font-medium">
                    {t('pagination.next')}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile filter sheet */}
      <AnimatePresence>
        {showFilters && (
          <div className="lg:hidden fixed inset-0 z-50">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50" onClick={() => setShowFilters(false)} />
            <motion.div initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
              className="absolute inset-y-0 left-0 w-80 bg-white p-6 overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-semibold text-gray-900">{t('vehicles.filters')}</h3>
                <button onClick={() => setShowFilters(false)} className="p-2 rounded-lg hover:bg-gray-100">
                  <X size={18} />
                </button>
              </div>
              <FilterSidebar filters={filters} onChange={updateFilter} onReset={resetFilters} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
