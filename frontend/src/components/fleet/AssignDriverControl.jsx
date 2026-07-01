import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { bookingAPI, driverAPI } from '@/services/api'
import { Check, Loader2, User, Star, UserCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'

// Booking states where a fleet owner may (re)assign a driver.
export const ASSIGNABLE_STATUSES = ['approved', 'confirmed', 'payment_pending', 'driver_assigned']

function DriverPicker({ onPick, isAssigning, currentDriverName }) {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: ['assignable-drivers'],
    queryFn: () => driverAPI.ownerList({ available: 'true' }),
  })
  const drivers = data?.data?.data?.results || data?.data?.data || []

  return (
    <div className="mt-4 p-4 bg-indigo-50 rounded-xl border border-indigo-100">
      <p className="text-sm font-medium text-gray-800 mb-3">{t('fleetOwner.bookings.chooseDriver')}</p>
      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-gray-500"><Loader2 size={14} className="animate-spin" /> {t('common.loading')}</div>
      ) : drivers.length === 0 ? (
        <p className="text-sm text-gray-500">{t('fleetOwner.bookings.noDrivers')}</p>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {drivers.map((driver) => (
            <button
              key={driver.id}
              onClick={() => onPick(driver.id)}
              disabled={isAssigning}
              className="w-full flex items-center gap-3 p-3 rounded-lg border border-gray-200 bg-white text-left hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors disabled:opacity-50"
            >
              <div className="w-9 h-9 bg-indigo-100 rounded-full flex items-center justify-center flex-shrink-0">
                <User size={16} className="text-indigo-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {driver.name}
                  {currentDriverName === driver.name && (
                    <span className="ml-2 text-[10px] text-indigo-600 font-semibold">{t('fleetOwner.bookings.currentlyAssigned')}</span>
                  )}
                </p>
                <p className="text-xs text-gray-500 flex items-center gap-2">
                  <span className="flex items-center gap-0.5"><Star size={11} className="text-amber-400 fill-amber-400" />{Number(driver.rating).toFixed(1)}</span>
                  <span>· {t('fleetOwner.bookings.tripsCount', { count: driver.total_trips })}</span>
                  {driver.city && <span>· {driver.city}</span>}
                </p>
              </div>
              {isAssigning ? <Loader2 size={14} className="animate-spin text-indigo-500" /> : <Check size={14} className="text-indigo-500" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Self-contained driver (re)assignment control for a single booking. Renders the
 * Assign/Reassign button + driver picker and runs the assign mutation, invalidating
 * both the owner bookings list and the fleet-owner dashboard so either surface stays
 * in sync. Renders nothing when the booking is not in an assignable state.
 */
export default function AssignDriverControl({ booking, className = '' }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [showDriverPicker, setShowDriverPicker] = useState(false)

  const assignMutation = useMutation({
    mutationFn: (driverId) => bookingAPI.assignDriver(booking.id, { driver_id: driverId }),
    onSuccess: () => {
      toast.success(t('fleetOwner.bookings.driverAssigned'))
      queryClient.invalidateQueries(['owner-bookings'])
      queryClient.invalidateQueries(['fleet-owner-dashboard'])
      setShowDriverPicker(false)
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('fleetOwner.bookings.actionFailed')),
  })

  if (!ASSIGNABLE_STATUSES.includes(booking.status)) return null

  return (
    <div className={className}>
      <button
        onClick={() => setShowDriverPicker((v) => !v)}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-sm font-medium hover:bg-indigo-100 transition-colors"
      >
        <UserCheck size={14} />
        {booking.driver_name ? t('fleetOwner.bookings.reassignDriver') : t('fleetOwner.bookings.assignDriver')}
      </button>
      {showDriverPicker && (
        <DriverPicker
          isAssigning={assignMutation.isPending}
          currentDriverName={booking.driver_name}
          onPick={(driverId) => assignMutation.mutate(driverId)}
        />
      )}
    </div>
  )
}
