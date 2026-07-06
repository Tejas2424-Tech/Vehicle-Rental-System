import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MapPin, Star, DollarSign, Truck, CheckCircle, Clock, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { driverAPI } from '@/services/api'
import ProgressRing from '@/components/driver/ProgressRing'
import { ALL_DOC_TYPES, indexDocs } from '@/components/driver/verificationConfig'
import toast from 'react-hot-toast'

export default function DriverDashboard() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['driver-dashboard'],
    queryFn: driverAPI.getDashboard,
  })
  // Documents/progress live on the profile payload, not the dashboard summary.
  const { data: profileData } = useQuery({
    queryKey: ['driver-profile'],
    queryFn: driverAPI.getProfile,
  })
  const { data: employmentData, isLoading: employmentLoading } = useQuery({
    queryKey: ['driver-employment'],
    queryFn: driverAPI.getEmployment,
  })
  const dashboard = data?.data?.data
  const driver = profileData?.data?.data
  const employment = employmentData?.data?.data

  const updateAvailabilityMutation = useMutation({
    mutationFn: (status) => driverAPI.updateAvailability({ availability_status: status }),
    onSuccess: (res) => {
      toast.success(res?.data?.message || t('driver.dashboard.availabilityUpdated', { defaultValue: 'Availability updated' }))
      queryClient.invalidateQueries(['driver-employment'])
      queryClient.invalidateQueries(['driver-dashboard'])
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('common.error', { defaultValue: 'Something went wrong' })),
  })

  if (isLoading) return <div className="space-y-4">{Array.from({length:4}).map((_,i)=><div key={i} className="h-24 skeleton rounded-2xl"/>)}</div>

  const status = dashboard?.verification_status
  const isApproved = status === 'approved'
  const docByType = indexDocs(driver?.documents)
  const uploaded = ALL_DOC_TYPES.filter((tp) => docByType[tp]).length
  const pending = (driver?.missing_documents?.length ?? (ALL_DOC_TYPES.length - uploaded))
  const rejected = driver?.rejected_documents?.length ?? 0
  const lastUpdate = driver?.updated_at
  const availabilityOptions = [
    { value: 'available', label: t('driver.dashboard.available', { defaultValue: 'Available' }), badge: 'bg-green-50 text-green-700 border-green-200' },
    { value: 'busy', label: t('driver.dashboard.busy', { defaultValue: 'Busy' }), badge: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
    { value: 'on_trip', label: t('driver.dashboard.onTrip', { defaultValue: 'On Trip' }), badge: 'bg-blue-50 text-blue-700 border-blue-200' },
    { value: 'offline', label: t('driver.dashboard.offline', { defaultValue: 'Offline' }), badge: 'bg-gray-50 text-gray-700 border-gray-200' },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-heading font-bold text-gray-900">{t('driver.dashboard.title')}</h1>
        {!isApproved && (
          <Link to="/driver/verification"
            className="mt-3 p-4 bg-white border border-gray-100 shadow-sm rounded-2xl flex items-center gap-4 hover:border-orange-200 transition-colors">
            <ProgressRing value={uploaded} max={ALL_DOC_TYPES.length} size={64} stroke={6} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-gray-900">{t('driver.dashboard.verificationPending')}</p>
                <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${
                  status === 'rejected' ? 'bg-red-50 text-red-600 border-red-200'
                    : status === 'under_review' ? 'bg-amber-50 text-amber-600 border-amber-200'
                    : 'bg-gray-50 text-gray-500 border-gray-200'}`}>
                  {status === 'rejected' ? t('driver.dashboard.rejected')
                    : status === 'under_review' ? t('driver.dashboard.underReview')
                    : t('driver.dashboard.completeVerification')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-gray-500">
                <span>{t('driver.verification.wizard.pendingCount', { count: pending })}</span>
                {rejected > 0 && <span className="text-red-500">{t('driver.verification.wizard.rejectedCount', { count: rejected })}</span>}
                {lastUpdate && <span>· {t('driver.verification.wizard.lastUpdate')}: {new Date(lastUpdate).toLocaleDateString('en-IN')}</span>}
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400 flex-shrink-0" />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: t('driver.dashboard.totalTrips'), value: dashboard?.total_trips || 0, icon: Truck, color: 'bg-blue-50 text-blue-600' },
          { title: t('driver.dashboard.assignedTrips'), value: dashboard?.assigned_trips || 0, icon: Clock, color: 'bg-yellow-50 text-yellow-600' },
          { title: t('driver.dashboard.completed'), value: dashboard?.completed_trips || 0, icon: CheckCircle, color: 'bg-green-50 text-green-600' },
          { title: t('driver.dashboard.totalEarnings'), value: `₹${(dashboard?.total_earnings || 0).toLocaleString('en-IN')}`, icon: DollarSign, color: 'bg-orange-50 text-orange-600' },
        ].map((stat) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{stat.title}</p>
                <p className="text-xl font-bold text-gray-900 mt-1">{stat.value}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.color}`}>
                <stat.icon size={20} />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-heading font-semibold text-gray-900">{t('driver.dashboard.employmentTitle', { defaultValue: 'Employment' })}</h2>
          <span className="text-xs text-gray-500">{t('driver.dashboard.employmentSubtitle', { defaultValue: 'Current role and work status' })}</span>
        </div>
        {employmentLoading ? (
          <div className="p-6 space-y-3">
            <div className="h-4 skeleton rounded" />
            <div className="h-4 skeleton rounded w-3/4" />
            <div className="h-20 skeleton rounded-2xl" />
          </div>
        ) : (
          <div className="p-6 grid lg:grid-cols-[1.1fr_0.9fr] gap-6">
            <div className="space-y-3">
              <div className="rounded-2xl bg-gray-50 p-4">
                <p className="text-xs uppercase tracking-wide text-gray-500">{t('driver.dashboard.currentEmployer', { defaultValue: 'Current Employer' })}</p>
                <p className="mt-1 font-semibold text-gray-900">{employment?.fleet_owner_name || t('driver.dashboard.notAssigned', { defaultValue: 'Not assigned yet' })}</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-gray-50 p-4">
                  <p className="text-xs uppercase tracking-wide text-gray-500">{t('driver.dashboard.assignedVehicle', { defaultValue: 'Assigned Vehicle' })}</p>
                  <p className="mt-1 font-semibold text-gray-900">{employment?.assigned_vehicle_name || t('driver.dashboard.notAssigned', { defaultValue: 'Not assigned yet' })}</p>
                </div>
                <div className="rounded-2xl bg-gray-50 p-4">
                  <p className="text-xs uppercase tracking-wide text-gray-500">{t('driver.dashboard.salary', { defaultValue: 'Salary' })}</p>
                  <p className="mt-1 font-semibold text-gray-900">{employment?.salary ? `₹${Number(employment.salary).toLocaleString('en-IN')}` : t('driver.dashboard.notProvided', { defaultValue: 'Not provided' })}</p>
                </div>
                <div className="rounded-2xl bg-gray-50 p-4 sm:col-span-2">
                  <p className="text-xs uppercase tracking-wide text-gray-500">{t('driver.dashboard.joiningDate', { defaultValue: 'Joining Date' })}</p>
                  <p className="mt-1 font-semibold text-gray-900">{employment?.joining_date ? new Date(employment.joining_date).toLocaleDateString('en-IN') : t('driver.dashboard.notProvided', { defaultValue: 'Not provided' })}</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-gray-100 p-4">
              <p className="text-sm font-semibold text-gray-900">{t('driver.dashboard.availabilityToggle', { defaultValue: 'Availability' })}</p>
              <p className="text-xs text-gray-500 mt-1">{t('driver.dashboard.availabilityHint', { defaultValue: 'Update your current availability' })}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {availabilityOptions.map((option) => {
                  const selected = employment?.availability_status === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => updateAvailabilityMutation.mutate(option.value)}
                      disabled={updateAvailabilityMutation.isPending}
                      className={`px-3 py-2 rounded-full text-sm font-medium border transition-colors ${selected ? option.badge : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Current trips */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-heading font-semibold text-gray-900">{t('driver.dashboard.activeTrips')}</h2>
          <Link to="/driver/trips" className="text-orange-500 text-sm font-medium hover:text-orange-600">{t('driver.dashboard.viewAll')}</Link>
        </div>
        {!dashboard?.recent_trips?.length ? (
          <div className="py-12 text-center text-gray-400 text-sm">
            <div className="text-3xl mb-2">🚗</div>
            {t('driver.dashboard.noActiveTrips')}
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {dashboard.recent_trips.map((trip) => (
              <div key={trip.id} className="px-6 py-4 flex items-center gap-4">
                <div className="w-9 h-9 bg-orange-100 rounded-xl flex items-center justify-center">
                  <Truck size={16} className="text-orange-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">{trip.vehicle_name}</p>
                  <p className="text-xs text-gray-500">{trip.booking_number} · {trip.pickup_address?.slice(0, 30)}...</p>
                </div>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                  trip.status === 'assigned' ? 'bg-yellow-50 text-yellow-700' :
                  trip.status === 'in_transit' ? 'bg-blue-50 text-blue-700' :
                  'bg-gray-50 text-gray-600'
                }`}>{t(`status.${trip.status}`, { defaultValue: trip.status.replace('_', ' ') })}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rating */}
      <div className="bg-gradient-to-r from-orange-500 to-orange-600 rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-orange-100 text-sm">{t('driver.dashboard.yourRating')}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-3xl font-bold">{dashboard?.rating || '0.0'}</span>
              <div className="flex gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} size={16} className={i < Math.round(dashboard?.rating || 0) ? 'fill-white text-white' : 'text-orange-300'} />
                ))}
              </div>
            </div>
          </div>
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center">
            <Star size={32} className="text-white" />
          </div>
        </div>
      </div>
    </div>
  )
}
