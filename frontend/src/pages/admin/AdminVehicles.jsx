import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Search, CheckCircle, XCircle, Loader2, Eye, Truck, Plus, Edit, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { vehicleAPI } from '@/services/api'
import toast from 'react-hot-toast'

const STATUS_COLORS = {
  available: 'bg-green-50 text-green-700 border-green-200',
  pending_approval: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  rented: 'bg-blue-50 text-blue-700 border-blue-200',
  maintenance: 'bg-orange-50 text-orange-700 border-orange-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  inactive: 'bg-gray-50 text-gray-700 border-gray-200',
}

function VehicleDetailModal({ vehicle, onClose, onApprove, onReject, isProcessing }) {
  const { t } = useTranslation()
  const [rejectNote, setRejectNote] = useState('')
  const [showReject, setShowReject] = useState(false)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-heading font-semibold text-gray-900">{vehicle.name}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <XCircle size={18} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          {vehicle.images?.[0]?.image && (
            <img src={vehicle.images[0].image} alt={vehicle.name}
              className="w-full h-48 object-cover rounded-xl" />
          )}
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              [t('admin.vehicles.category'), t(`vehicleCategory.${vehicle.category}`, { defaultValue: vehicle.category?.replace(/_/g, ' ') })],
              [t('admin.vehicles.owner'), vehicle.owner?.full_name || vehicle.owner?.email],
              [t('admin.vehicles.year'), vehicle.year],
              [t('admin.vehicles.registration'), vehicle.registration_number],
              [t('admin.vehicles.dailyRate'), `₹${Number(vehicle.price_per_day).toLocaleString('en-IN')}`],
              [t('admin.vehicles.city'), vehicle.location_city],
              [t('admin.vehicles.capacity'), `${vehicle.capacity_tons} MT`],
              [t('admin.vehicles.fuel'), t(`fuelType.${vehicle.fuel_type}`, { defaultValue: vehicle.fuel_type })],
            ].map(([label, val]) => (
              <div key={label}>
                <p className="text-xs text-gray-400 mb-0.5">{label}</p>
                <p className="text-gray-700 capitalize">{val || '—'}</p>
              </div>
            ))}
          </div>
          {vehicle.description && (
            <p className="text-sm text-gray-500">{vehicle.description}</p>
          )}
        </div>
        {vehicle.status === 'pending_approval' && (
          <div className="p-6 border-t border-gray-100 space-y-3">
            {!showReject ? (
              <div className="flex gap-3">
                <button onClick={() => onApprove(vehicle.id)} disabled={isProcessing}
                  className="flex-1 btn-primary flex items-center justify-center gap-2 py-3 text-sm">
                  {isProcessing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                  {t('admin.vehicles.approveVehicle')}
                </button>
                <button onClick={() => setShowReject(true)}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-50 text-red-700 border border-red-200 text-sm font-medium hover:bg-red-100">
                  <XCircle size={14} /> {t('admin.vehicles.reject')}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <textarea value={rejectNote} onChange={(e) => setRejectNote(e.target.value)}
                  placeholder={t('admin.vehicles.rejectionPlaceholder')} rows={3}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none resize-none" />
                <div className="flex gap-2">
                  <button onClick={() => onReject(vehicle.id, rejectNote)} disabled={isProcessing}
                    className="flex-1 py-2.5 bg-red-600 text-white text-sm rounded-lg font-medium hover:bg-red-700 disabled:opacity-50">
                    {t('admin.vehicles.confirmReject')}
                  </button>
                  <button onClick={() => setShowReject(false)}
                    className="px-4 py-2.5 border border-gray-200 text-sm rounded-lg text-gray-600">
                    {t('admin.vehicles.cancel')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function AdminVehicles() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const { data, isLoading } = useQuery({
    queryKey: ['admin-vehicles', search, status, page],
    queryFn: () => vehicleAPI.adminList({ search, status: status || undefined, page }),
  })
  const vehicles = data?.data?.data?.results || []
  const count = data?.data?.data?.count || 0
  const totalPages = Math.ceil(count / 20)

  const approveMutation = useMutation({
    mutationFn: ({ id, action, rejection_reason }) => vehicleAPI.adminApprove(id, { action, rejection_reason }),
    onSuccess: (_, vars) => {
      toast.success(vars.action === 'approve' ? t('admin.vehicles.approved') : t('admin.vehicles.rejected'))
      queryClient.invalidateQueries(['admin-vehicles'])
      setSelected(null)
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('admin.vehicles.actionFailed')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => vehicleAPI.adminDelete(id),
    onSuccess: () => {
      toast.success(t('admin.vehicles.deleted'))
      queryClient.invalidateQueries(['admin-vehicles'])
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('admin.vehicles.deleteFailed')),
  })

  const handleDelete = (id) => {
    if (window.confirm(t('admin.vehicles.deleteConfirm'))) {
      deleteMutation.mutate(id)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('admin.vehicles.title')}</h1>
          <p className="text-gray-500 text-sm mt-1">{t('admin.vehicles.totalVehicles', { count })}</p>
        </div>
        <Link to="/admin/vehicles/add" className="btn-primary flex items-center gap-2 px-4 py-2.5">
          <Plus size={18} />
          {t('admin.vehicles.addVehicle')}
        </Link>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="search" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder={t('admin.vehicles.searchPlaceholder')}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}
          className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white">
          <option value="">{t('admin.vehicles.allStatus')}</option>
          <option value="pending_approval">{t('vehicleStatus.pending_approval')}</option>
          <option value="available">{t('vehicleStatus.available')}</option>
          <option value="rented">{t('vehicleStatus.rented')}</option>
          <option value="maintenance">{t('vehicleStatus.maintenance')}</option>
          <option value="rejected">{t('vehicleStatus.rejected')}</option>
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 skeleton rounded-xl" />)}
        </div>
      ) : vehicles.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
          <Truck size={32} className="text-gray-300 mx-auto mb-2" />
          <p className="text-gray-400 text-sm">{t('admin.vehicles.noVehicles')}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="divide-y divide-gray-50">
            {vehicles.map((vehicle) => (
              <motion.div key={vehicle.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 hover:bg-gray-50/50 transition-colors">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
                    {vehicle.images?.[0]?.image
                      ? <img src={vehicle.images[0].image} alt={vehicle.name} className="w-full h-full object-cover" />
                      : <div className="w-full h-full flex items-center justify-center"><Truck size={20} className="text-gray-400" /></div>
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm">{vehicle.name}</p>
                    <p className="text-xs text-gray-400 truncate">
                      {vehicle.owner?.full_name || vehicle.owner?.email} · {t(`vehicleCategory.${vehicle.category}`, { defaultValue: vehicle.category?.replace(/_/g, ' ') })} · {vehicle.location_city}
                    </p>
                    <p className="text-xs text-orange-600 font-medium mt-0.5">
                      ₹{Number(vehicle.price_per_day).toLocaleString('en-IN')}/day
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${STATUS_COLORS[vehicle.status] || 'bg-gray-50 text-gray-700 border-gray-200'}`}>
                    {t(`vehicleStatus.${vehicle.status}`, { defaultValue: vehicle.status?.replace('_', ' ') })}
                  </span>
                  <Link to={`/admin/vehicles/${vehicle.id}/edit`} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                    <Edit size={15} />
                  </Link>
                  <button onClick={() => handleDelete(vehicle.id)} disabled={deleteMutation.isPending} className="p-2 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors">
                    {deleteMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                  </button>
                  <button onClick={() => setSelected(vehicle)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                    <Eye size={15} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button onClick={() => setPage((p) => p - 1)} disabled={page === 1}
            className="px-4 py-2 text-sm rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50">
            {t('pagination.previous')}
          </button>
          <span className="text-sm text-gray-500">{t('pagination.pageOf', { page, total: totalPages })}</span>
          <button onClick={() => setPage((p) => p + 1)} disabled={page === totalPages}
            className="px-4 py-2 text-sm rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50">
            {t('pagination.next')}
          </button>
        </div>
      )}

      {selected && (
        <VehicleDetailModal
          vehicle={selected}
          onClose={() => setSelected(null)}
          onApprove={(id) => approveMutation.mutate({ id, action: 'approve' })}
          onReject={(id, reason) => approveMutation.mutate({ id, action: 'reject', rejection_reason: reason })}
          isProcessing={approveMutation.isPending}
        />
      )}
    </div>
  )
}
