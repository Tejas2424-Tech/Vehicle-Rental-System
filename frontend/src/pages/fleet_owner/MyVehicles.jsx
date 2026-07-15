import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, Search, Filter, Edit, Trash2, Eye, Image,
  CheckCircle, XCircle, Clock, AlertTriangle, Star,
  MoreVertical, Power, RotateCcw
} from 'lucide-react'
import { vehicleAPI } from '@/services/api'
import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'

const statusConfig = {
  available: { label: 'Available', color: 'green', icon: CheckCircle },
  booked: { label: 'Booked', color: 'blue', icon: Clock },
  maintenance: { label: 'Maintenance', color: 'yellow', icon: AlertTriangle },
  inactive: { label: 'Inactive', color: 'gray', icon: XCircle },
  pending_approval: { label: 'Pending Approval', color: 'yellow', icon: Clock },
  rejected: { label: 'Rejected', color: 'red', icon: XCircle },
}

function VehicleCard({ vehicle, onDeactivate, onReactivate, onPermanentDelete }) {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const status = statusConfig[vehicle.status] || statusConfig.inactive
  const StatusIcon = status.icon
  const isInactive = vehicle.status === 'inactive'

  useEffect(() => {
    if (!menuOpen) return
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [menuOpen])
  const colorMap = {
    green: 'bg-green-50 text-green-700 border-green-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    yellow: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    gray: 'bg-gray-50 text-gray-700 border-gray-200',
    red: 'bg-red-50 text-red-700 border-red-200',
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden card-hover"
    >
      {/* Image */}
      <div className="relative h-44 bg-gray-50">
        {vehicle.primary_image ? (
          <img src={vehicle.primary_image} alt={vehicle.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-4xl opacity-30">🚛</div>
          </div>
        )}
        <div className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${colorMap[status.color]}`}>
          <StatusIcon size={12} />
          {t(`vehicleStatus.${vehicle.status}`, { defaultValue: status.label })}
        </div>
        {vehicle.is_featured && (
          <div className="absolute top-3 right-3 bg-orange-500 text-white text-xs px-2.5 py-1 rounded-full">
            {t('fleetOwner.vehicles.featured')}
          </div>
        )}
      </div>

      <div className="p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-heading font-semibold text-gray-900">{vehicle.name}</h3>
            <p className="text-sm text-gray-500 mt-0.5">{vehicle.brand} {vehicle.model} · {vehicle.year}</p>
          </div>
          <div className="text-right flex-shrink-0">
            <div className="text-lg font-bold text-orange-600">₹{Number(vehicle.price_per_day).toLocaleString('en-IN')}</div>
            <div className="text-xs text-gray-400">{t('fleetOwner.vehicles.perDay')}</div>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <Star size={11} className="text-orange-400 fill-orange-400" />
            {vehicle.rating || '0.0'} ({vehicle.total_reviews})
          </span>
          <span>{t('fleetOwner.bookingsCount', { count: vehicle.total_bookings })}</span>
          <span>{vehicle.location_city}</span>
        </div>

        <div className="mt-4 flex gap-2">
          <Link to={`/fleet-owner/vehicles/${vehicle.id}/edit`}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-colors">
            <Edit size={13} /> {t('fleetOwner.vehicles.edit')}
          </Link>
          <Link to={`/vehicles/${vehicle.id}`}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:border-blue-300 hover:text-blue-600 transition-colors">
            <Eye size={13} /> {t('fleetOwner.vehicles.view')}
          </Link>
          <div className="relative" ref={menuRef}>
            <button onClick={() => setMenuOpen((o) => !o)}
              className="px-3 py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:border-gray-300 hover:text-gray-900 transition-colors">
              <MoreVertical size={13} />
            </button>
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.12 }}
                  className="absolute right-0 bottom-full mb-2 w-52 bg-white rounded-xl border border-gray-100 shadow-lg py-1.5 z-20"
                >
                  {isInactive ? (
                    <button
                      onClick={() => { setMenuOpen(false); onReactivate(vehicle) }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-green-700 hover:bg-green-50 transition-colors"
                    >
                      <RotateCcw size={14} /> {t('fleetOwner.vehicles.reactivate')}
                    </button>
                  ) : (
                    <button
                      onClick={() => { setMenuOpen(false); onDeactivate(vehicle) }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <Power size={14} /> {t('fleetOwner.vehicles.deactivate')}
                    </button>
                  )}
                  <div className="my-1 border-t border-gray-100" />
                  <button
                    onClick={() => { setMenuOpen(false); onPermanentDelete(vehicle) }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 size={14} /> {t('fleetOwner.vehicles.deletePermanently')}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export default function MyVehicles() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['my-vehicles', search, statusFilter],
    queryFn: () => vehicleAPI.myList({ search, status: statusFilter || undefined }),
  })
  const vehicles = data?.data?.data?.results || []

  const invalidate = () => queryClient.invalidateQueries(['my-vehicles'])
  const onError = (err) => toast.error(err.response?.data?.error?.message || t('fleetOwner.vehicles.deleteFailed'))

  const deactivateMutation = useMutation({
    mutationFn: vehicleAPI.deactivate,
    onSuccess: () => { toast.success(t('fleetOwner.vehicles.deactivated')); invalidate() },
    onError,
  })
  const reactivateMutation = useMutation({
    mutationFn: vehicleAPI.reactivate,
    onSuccess: () => { toast.success(t('fleetOwner.vehicles.reactivated')); invalidate() },
    onError,
  })
  const permanentDeleteMutation = useMutation({
    mutationFn: vehicleAPI.permanentDelete,
    onSuccess: () => { toast.success(t('fleetOwner.vehicles.deletedPermanently')); invalidate() },
    onError,
  })

  const handleDeactivate = (v) => {
    if (window.confirm(t('fleetOwner.vehicles.deactivateConfirm'))) deactivateMutation.mutate(v.id)
  }
  const handleReactivate = (v) => reactivateMutation.mutate(v.id)
  const handlePermanentDelete = (v) => {
    if (window.confirm(t('fleetOwner.vehicles.deletePermanentlyConfirm', { name: v.name }))) {
      permanentDeleteMutation.mutate(v.id)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('fleetOwner.vehicles.title')}</h1>
          <p className="text-gray-500 text-sm mt-1">{t('fleetOwner.vehicles.count', { count: vehicles.length })}</p>
        </div>
        <Link to="/fleet-owner/vehicles/add" className="btn-primary text-sm px-5 py-2.5 flex items-center gap-2">
          <Plus size={16} />
          {t('fleetOwner.vehicles.addVehicle')}
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder={t('fleetOwner.vehicles.searchPlaceholder')}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
          />
        </div>
        <select
          value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
        >
          <option value="">{t('fleetOwner.vehicles.allStatus')}</option>
          {Object.entries(statusConfig).map(([value, config]) => (
            <option key={value} value={value}>{t(`vehicleStatus.${value}`, { defaultValue: config.label })}</option>
          ))}
        </select>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-72 skeleton rounded-2xl" />
          ))}
        </div>
      ) : vehicles.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
          <div className="text-5xl mb-4">🚛</div>
          <h3 className="font-heading font-semibold text-gray-900 mb-2">{t('fleetOwner.vehicles.noVehicles')}</h3>
          <p className="text-gray-500 text-sm mb-6">{t('fleetOwner.vehicles.noVehiclesDesc')}</p>
          <Link to="/fleet-owner/vehicles/add" className="btn-primary text-sm px-6 py-2.5">
            {t('fleetOwner.vehicles.addFirst')}
          </Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {vehicles.map((vehicle) => (
            <VehicleCard
              key={vehicle.id}
              vehicle={vehicle}
              onDeactivate={handleDeactivate}
              onReactivate={handleReactivate}
              onPermanentDelete={handlePermanentDelete}
            />
          ))}
        </div>
      )}
    </div>
  )
}
