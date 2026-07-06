import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users, Search, MapPin, Star, CheckCircle, Plus, X, Truck,
  Phone, Mail, Calendar, Award, Briefcase, Trash2, Eye, Car,
} from 'lucide-react'
import { driverAPI, vehicleAPI } from '@/services/api'
import toast from 'react-hot-toast'

const VEHICLE_TYPE_OPTIONS = [
  'Truck', 'Mini Truck', 'Pickup', 'Tempo', 'Trailer',
  'Container', 'Tanker', 'Bus', 'Car', 'Van',
]

const AVAILABILITY_STYLES = {
  available: 'bg-green-50 text-green-700',
  busy: 'bg-yellow-50 text-yellow-700',
  on_trip: 'bg-blue-50 text-blue-700',
  offline: 'bg-gray-100 text-gray-500',
}

function initials(name) {
  if (!name) return '?'
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
}

function StarRating({ rating = 0 }) {
  const r = Number(rating) || 0
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} size={13} className={i < Math.round(r) ? 'fill-amber-400 text-amber-400' : 'text-gray-200'} />
      ))}
      <span className="text-xs text-gray-500 ml-1">{r.toFixed(1)}</span>
    </div>
  )
}

function Avatar({ name, photo, size = 'md' }) {
  const dim = size === 'lg' ? 'w-16 h-16 text-lg' : 'w-12 h-12 text-sm'
  if (photo) {
    return <img src={photo} alt={name} className={`${dim} rounded-full object-cover flex-shrink-0`} />
  }
  return (
    <div className={`${dim} rounded-full bg-orange-100 text-orange-600 font-semibold flex items-center justify-center flex-shrink-0`}>
      {initials(name)}
    </div>
  )
}

// ----------------------------- Marketplace card -----------------------------
function DriverMarketplaceCard({ driver, onView, onHire }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col">
      <div className="flex items-start gap-3">
        <Avatar name={driver.name} photo={driver.photo} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="font-semibold text-gray-900 truncate">{driver.name || 'Driver'}</h3>
            {driver.verification_status === 'approved' && (
              <CheckCircle size={15} className="text-green-500 flex-shrink-0" />
            )}
          </div>
          <StarRating rating={driver.rating} />
          <p className="text-xs text-gray-500 mt-1">{driver.experience_years || 0} yrs exp · {driver.total_trips || 0} trips</p>
        </div>
      </div>

      <div className="mt-3 space-y-2 text-sm text-gray-600 flex-1">
        {driver.city && (
          <p className="flex items-center gap-1.5"><MapPin size={14} className="text-gray-400" />{driver.city}{driver.state ? `, ${driver.state}` : ''}</p>
        )}
        {Array.isArray(driver.vehicle_types) && driver.vehicle_types.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {driver.vehicle_types.slice(0, 4).map((vt) => (
              <span key={vt} className="text-[11px] px-2 py-0.5 rounded-lg bg-gray-50 text-gray-600 border border-gray-100">{vt}</span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${AVAILABILITY_STYLES[driver.availability_status] || AVAILABILITY_STYLES.offline}`}>
          {(driver.availability_status || 'available').replace('_', ' ')}
        </span>
      </div>

      <div className="mt-4 flex gap-2">
        <button onClick={() => onView(driver)}
          className="flex-1 border border-gray-200 text-gray-600 hover:bg-gray-50 px-3 py-2 rounded-xl text-sm font-medium transition-colors">
          View Profile
        </button>
        <button onClick={() => onHire(driver)}
          className="flex-1 bg-orange-500 hover:bg-orange-600 text-white px-3 py-2 rounded-xl text-sm font-medium transition-colors">
          Hire Driver
        </button>
      </div>
    </motion.div>
  )
}

// ----------------------------- My driver card -----------------------------
function DriverCard({ driver, onView, onAssign, onRemove }) {
  const isMarketplace = driver.source === 'marketplace'
  const name = driver.name
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-start gap-3">
        <Avatar name={name} photo={driver.photo || driver.photo_url} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-gray-900 truncate">{name || 'Driver'}</h3>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium border ${
              isMarketplace ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-purple-50 text-purple-700 border-purple-200'
            }`}>{isMarketplace ? 'Marketplace' : 'Private'}</span>
          </div>
          <span className={`inline-block mt-1 text-[11px] px-2 py-0.5 rounded-full font-medium ${AVAILABILITY_STYLES[driver.availability_status] || AVAILABILITY_STYLES.offline}`}>
            {(driver.availability_status || 'available').replace('_', ' ')}
          </span>
        </div>
      </div>

      <div className="mt-3 space-y-1.5 text-sm text-gray-600">
        <p className="flex items-center gap-1.5"><Car size={14} className="text-gray-400" />
          {driver.assigned_vehicle_name || <span className="text-gray-400">No vehicle assigned</span>}
        </p>
        {driver.phone && <p className="flex items-center gap-1.5"><Phone size={14} className="text-gray-400" />{driver.phone}</p>}
        {(driver.joined_at || driver.joining_date) && (
          <p className="flex items-center gap-1.5"><Calendar size={14} className="text-gray-400" />
            Joined {new Date(driver.joined_at || driver.joining_date).toLocaleDateString('en-IN')}
          </p>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        <button onClick={() => onView(driver)}
          className="border border-gray-200 text-gray-600 hover:bg-gray-50 px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-1.5">
          <Eye size={14} /> View
        </button>
        {isMarketplace && (
          <button onClick={() => onAssign(driver)}
            className="border border-gray-200 text-gray-600 hover:bg-gray-50 px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-1.5">
            <Truck size={14} /> Assign
          </button>
        )}
        <button onClick={() => onRemove(driver)}
          className="ml-auto border border-red-200 text-red-500 hover:bg-red-50 px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-1.5">
          <Trash2 size={14} /> Remove
        </button>
      </div>
    </motion.div>
  )
}

// ----------------------------- Modal shell -----------------------------
function ModalShell({ children, onClose, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className={`bg-white rounded-2xl shadow-xl w-full ${wide ? 'max-w-lg' : 'max-w-md'} max-h-[90vh] overflow-y-auto`}>
        {children}
      </motion.div>
    </div>
  )
}

// ----------------------------- Hire confirm -----------------------------
function HireConfirmModal({ driver, onConfirm, onClose, isPending }) {
  return (
    <ModalShell onClose={onClose}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-semibold text-lg text-gray-900">Hire Driver</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="flex items-center gap-3 mb-4">
          <Avatar name={driver.name} photo={driver.photo} />
          <div>
            <p className="font-medium text-gray-900">{driver.name}</p>
            <p className="text-sm text-gray-500">{driver.experience_years || 0} yrs · {driver.city || '—'}</p>
          </div>
        </div>
        <p className="text-sm text-gray-600 mb-6">
          Are you sure you want to hire <span className="font-medium">{driver.name}</span> to your fleet?
          They will be added to your drivers list.
        </p>
        <div className="flex gap-3">
          <button onClick={onClose} disabled={isPending}
            className="flex-1 border border-gray-200 text-gray-600 hover:bg-gray-50 px-4 py-2 rounded-xl text-sm font-medium">Cancel</button>
          <button onClick={onConfirm} disabled={isPending}
            className="flex-1 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-60">
            {isPending ? 'Hiring…' : 'Confirm Hire'}
          </button>
        </div>
      </div>
    </ModalShell>
  )
}

// ----------------------------- Profile modal -----------------------------
function DriverProfileModal({ driver, onClose, onHire, isMyDriver }) {
  const rows = [
    { icon: MapPin, label: 'City', value: [driver.city, driver.state].filter(Boolean).join(', ') },
    { icon: Award, label: 'Experience', value: driver.experience_years != null ? `${driver.experience_years} years` : null },
    { icon: Phone, label: 'Phone', value: driver.phone },
    { icon: Mail, label: 'Email', value: driver.email },
    { icon: Star, label: 'Rating', value: driver.rating != null ? `${Number(driver.rating).toFixed(1)} (${driver.total_reviews || 0} reviews)` : null },
    { icon: Truck, label: 'Total Trips', value: driver.total_trips },
    { icon: Car, label: 'Assigned Vehicle', value: driver.assigned_vehicle_name },
    { icon: Briefcase, label: 'Salary', value: driver.salary ? `₹${Number(driver.salary).toLocaleString('en-IN')}` : null },
  ].filter((r) => r.value !== null && r.value !== undefined && r.value !== '')

  return (
    <ModalShell onClose={onClose} wide>
      <div className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <Avatar name={driver.name} photo={driver.photo || driver.photo_url} size="lg" />
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-heading font-semibold text-lg text-gray-900">{driver.name}</h3>
                {driver.verification_status === 'approved' && <CheckCircle size={16} className="text-green-500" />}
              </div>
              <span className={`inline-block mt-1 text-[11px] px-2 py-0.5 rounded-full font-medium ${AVAILABILITY_STYLES[driver.availability_status] || AVAILABILITY_STYLES.offline}`}>
                {(driver.availability_status || 'available').replace('_', ' ')}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {rows.map((r) => (
            <div key={r.label} className="bg-gray-50 rounded-xl p-3">
              <p className="text-xs text-gray-500 flex items-center gap-1.5 mb-0.5"><r.icon size={12} />{r.label}</p>
              <p className="text-sm font-medium text-gray-900">{String(r.value)}</p>
            </div>
          ))}
        </div>

        {Array.isArray(driver.vehicle_types) && driver.vehicle_types.length > 0 && (
          <div className="mt-4">
            <p className="text-xs text-gray-500 mb-1.5">Vehicle Types</p>
            <div className="flex flex-wrap gap-1.5">
              {driver.vehicle_types.map((vt) => (
                <span key={vt} className="text-xs px-2 py-1 rounded-lg bg-orange-50 text-orange-600">{vt}</span>
              ))}
            </div>
          </div>
        )}

        {driver.notes && (
          <div className="mt-4">
            <p className="text-xs text-gray-500 mb-1">Notes</p>
            <p className="text-sm text-gray-700">{driver.notes}</p>
          </div>
        )}

        {!isMyDriver && onHire && (
          <button onClick={() => onHire(driver)}
            className="mt-6 w-full bg-orange-500 hover:bg-orange-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium">
            Hire Driver
          </button>
        )}
      </div>
    </ModalShell>
  )
}

// ----------------------------- Add private driver -----------------------------
function AddPrivateDriverModal({ onClose, onSave, isSaving }) {
  const [form, setForm] = useState({
    name: '', phone: '', email: '', city: '', license_number: '', license_expiry: '',
    experience_years: '', salary: '', joining_date: '', emergency_contact: '', notes: '',
    vehicle_types: [],
  })
  const [photo, setPhoto] = useState(null)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const toggleVT = (vt) => setForm((f) => ({
    ...f,
    vehicle_types: f.vehicle_types.includes(vt) ? f.vehicle_types.filter((x) => x !== vt) : [...f.vehicle_types, vt],
  }))

  const submit = (e) => {
    e.preventDefault()
    if (!form.name || !form.phone || !form.license_number) {
      toast.error('Name, phone and license number are required')
      return
    }
    const fd = new FormData()
    Object.entries(form).forEach(([k, v]) => {
      if (k === 'vehicle_types') {
        fd.append('vehicle_types', JSON.stringify(v))
      } else if (v !== '' && v != null) {
        fd.append(k, v)
      }
    })
    if (photo) fd.append('photo', photo)
    onSave(fd)
  }

  const input = 'w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-300'
  const label = 'block text-xs font-medium text-gray-600 mb-1'

  return (
    <ModalShell onClose={onClose} wide>
      <form onSubmit={submit} className="p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-heading font-semibold text-lg text-gray-900">Add Private Driver</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={label}>Name *</label>
            <input className={input} value={form.name} onChange={(e) => set('name', e.target.value)} />
          </div>
          <div>
            <label className={label}>Phone *</label>
            <input className={input} value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          </div>
          <div>
            <label className={label}>Email</label>
            <input type="email" className={input} value={form.email} onChange={(e) => set('email', e.target.value)} />
          </div>
          <div>
            <label className={label}>City</label>
            <input className={input} value={form.city} onChange={(e) => set('city', e.target.value)} />
          </div>
          <div>
            <label className={label}>License Number *</label>
            <input className={input} value={form.license_number} onChange={(e) => set('license_number', e.target.value)} />
          </div>
          <div>
            <label className={label}>License Expiry</label>
            <input type="date" className={input} value={form.license_expiry} onChange={(e) => set('license_expiry', e.target.value)} />
          </div>
          <div>
            <label className={label}>Experience (years)</label>
            <input type="number" min="0" className={input} value={form.experience_years} onChange={(e) => set('experience_years', e.target.value)} />
          </div>
          <div>
            <label className={label}>Salary (₹)</label>
            <input type="number" min="0" className={input} value={form.salary} onChange={(e) => set('salary', e.target.value)} />
          </div>
          <div>
            <label className={label}>Joining Date</label>
            <input type="date" className={input} value={form.joining_date} onChange={(e) => set('joining_date', e.target.value)} />
          </div>
          <div>
            <label className={label}>Emergency Contact</label>
            <input className={input} value={form.emergency_contact} onChange={(e) => set('emergency_contact', e.target.value)} />
          </div>
        </div>

        <div className="mt-4">
          <label className={label}>Vehicle Types</label>
          <div className="flex flex-wrap gap-2">
            {VEHICLE_TYPE_OPTIONS.map((vt) => (
              <button type="button" key={vt} onClick={() => toggleVT(vt)}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  form.vehicle_types.includes(vt)
                    ? 'bg-orange-50 text-orange-600 border-orange-300'
                    : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                }`}>{vt}</button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <label className={label}>Notes</label>
          <textarea rows={2} className={input} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </div>

        <div className="mt-4">
          <label className={label}>Photo</label>
          <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)}
            className="text-sm text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-orange-50 file:text-orange-600 file:text-sm" />
        </div>

        <div className="mt-6 flex gap-3">
          <button type="button" onClick={onClose} disabled={isSaving}
            className="flex-1 border border-gray-200 text-gray-600 hover:bg-gray-50 px-4 py-2 rounded-xl text-sm font-medium">Cancel</button>
          <button type="submit" disabled={isSaving}
            className="flex-1 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-60">
            {isSaving ? 'Saving…' : 'Add Driver'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

// ----------------------------- Assign vehicle -----------------------------
function AssignVehicleModal({ driverId, driverName, currentVehicleId, vehicles, onAssign, onClose, isSaving }) {
  const [vehicleId, setVehicleId] = useState(currentVehicleId || '')
  return (
    <ModalShell onClose={onClose}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-semibold text-lg text-gray-900">Assign Vehicle</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <p className="text-sm text-gray-600 mb-4">Assign a vehicle to <span className="font-medium">{driverName}</span>.</p>
        <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}
          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 mb-6">
          <option value="">— No vehicle —</option>
          {(vehicles || []).map((v) => (
            <option key={v.id} value={v.id}>{v.name}{v.registration_number ? ` (${v.registration_number})` : ''}</option>
          ))}
        </select>
        <div className="flex gap-3">
          <button onClick={onClose} disabled={isSaving}
            className="flex-1 border border-gray-200 text-gray-600 hover:bg-gray-50 px-4 py-2 rounded-xl text-sm font-medium">Cancel</button>
          <button onClick={() => onAssign(driverId, { vehicle_id: vehicleId || null })} disabled={isSaving}
            className="flex-1 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-60">
            {isSaving ? 'Saving…' : 'Assign'}
          </button>
        </div>
      </div>
    </ModalShell>
  )
}

// ----------------------------- Shared UI bits -----------------------------
function CardSkeleton() {
  return <div className="h-56 skeleton rounded-2xl" />
}

function EmptyState({ icon: Icon, title, subtitle }) {
  return (
    <div className="col-span-full py-16 text-center">
      <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center mx-auto mb-3">
        <Icon size={26} className="text-gray-300" />
      </div>
      <p className="text-gray-700 font-medium">{title}</p>
      {subtitle && <p className="text-sm text-gray-400 mt-1">{subtitle}</p>}
    </div>
  )
}

// =============================== PAGE ===============================
export default function FleetDrivers() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('hire')
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('')

  // modal state
  const [hireTarget, setHireTarget] = useState(null)
  const [profileTarget, setProfileTarget] = useState(null)
  const [showAddPrivate, setShowAddPrivate] = useState(false)
  const [assignTarget, setAssignTarget] = useState(null)

  // ---- Marketplace ----
  const { data: marketData, isLoading: marketLoading } = useQuery({
    queryKey: ['driver-marketplace', search, city],
    queryFn: () => driverAPI.marketplace({ search: search || undefined, city: city || undefined }),
    enabled: tab === 'hire',
  })
  const marketRaw = marketData?.data?.data
  const marketplaceDrivers = Array.isArray(marketRaw) ? marketRaw : (marketRaw?.results || [])

  // ---- My drivers ----
  const { data: myData, isLoading: myLoading } = useQuery({
    queryKey: ['fleet-my-drivers'],
    queryFn: () => driverAPI.myDrivers(),
    enabled: tab === 'mine',
  })
  const myDrivers = myData?.data?.data
  const combinedMine = [
    ...(myDrivers?.marketplace_drivers || []),
    ...(myDrivers?.private_drivers || []),
  ]

  // ---- Vehicles (for assign modal) ----
  const { data: vehData } = useQuery({
    queryKey: ['fleet-vehicles-for-assign'],
    queryFn: () => vehicleAPI.myList({ page_size: 100 }),
    enabled: !!assignTarget,
  })
  const vehRaw = vehData?.data?.data
  const vehicles = Array.isArray(vehRaw) ? vehRaw : (vehRaw?.results || [])

  // ---- Mutations ----
  const hireMutation = useMutation({
    mutationFn: (id) => driverAPI.hireDriver(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['driver-marketplace'])
      queryClient.invalidateQueries(['fleet-my-drivers'])
      toast.success('Driver hired successfully')
      setHireTarget(null)
      setProfileTarget(null)
    },
    onError: (e) => toast.error(e?.response?.data?.error?.message || 'Failed to hire driver'),
  })

  const releaseMutation = useMutation({
    mutationFn: (driver) => driver.source === 'private'
      ? driverAPI.privateDelete(driver.id)
      : driverAPI.releaseDriver(driver.id),
    onSuccess: () => {
      queryClient.invalidateQueries(['fleet-my-drivers'])
      toast.success('Driver removed')
    },
    onError: (e) => toast.error(e?.response?.data?.error?.message || 'Failed to remove driver'),
  })

  const addPrivateMutation = useMutation({
    mutationFn: (fd) => driverAPI.privateCreate(fd),
    onSuccess: () => {
      queryClient.invalidateQueries(['fleet-my-drivers'])
      toast.success('Private driver added')
      setShowAddPrivate(false)
    },
    onError: (e) => toast.error(e?.response?.data?.error?.message || 'Failed to add driver'),
  })

  const assignMutation = useMutation({
    mutationFn: ({ id, data }) => driverAPI.assignVehicle(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['fleet-my-drivers'])
      toast.success('Vehicle assigned')
      setAssignTarget(null)
    },
    onError: (e) => toast.error(e?.response?.data?.error?.message || 'Failed to assign vehicle'),
  })

  const tabBtn = (id, labelText) => (
    <button onClick={() => setTab(id)}
      className={`px-4 py-2.5 text-sm transition-colors border-b-2 -mb-px ${
        tab === id ? 'border-orange-500 text-orange-600 font-medium' : 'border-transparent text-gray-500 hover:text-gray-700'
      }`}>{labelText}</button>
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-gray-900">Drivers</h1>
        <p className="text-sm text-gray-500 mt-1">Hire marketplace drivers or manage your own fleet.</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 px-4">
          <div className="flex">
            {tabBtn('hire', 'Hire Drivers')}
            {tabBtn('mine', 'My Drivers')}
          </div>
          {tab === 'mine' && (
            <button onClick={() => setShowAddPrivate(true)}
              className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5 my-2">
              <Plus size={16} /> Add Driver
            </button>
          )}
        </div>

        <div className="p-5">
          {/* ---------------- Hire tab ---------------- */}
          {tab === 'hire' && (
            <>
              <div className="flex flex-col sm:flex-row gap-3 mb-5">
                <div className="relative flex-1">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name…"
                    className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
                </div>
                <div className="relative sm:w-56">
                  <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Filter by city…"
                    className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-200" />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {marketLoading
                  ? Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)
                  : marketplaceDrivers.length === 0
                    ? <EmptyState icon={Users} title="No drivers available" subtitle="Try adjusting your search or city filter." />
                    : marketplaceDrivers.map((d) => (
                      <DriverMarketplaceCard key={d.id} driver={d}
                        onView={setProfileTarget}
                        onHire={setHireTarget} />
                    ))}
              </div>
            </>
          )}

          {/* ---------------- My drivers tab ---------------- */}
          {tab === 'mine' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {myLoading
                ? Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)
                : combinedMine.length === 0
                  ? <EmptyState icon={Users} title="No drivers yet" subtitle="Hire from the marketplace or add a private driver." />
                  : combinedMine.map((d) => (
                    <DriverCard key={d.id} driver={d}
                      onView={setProfileTarget}
                      onAssign={setAssignTarget}
                      onRemove={(driver) => {
                        if (window.confirm(`Remove ${driver.name} from your fleet?`)) releaseMutation.mutate(driver)
                      }} />
                  ))}
            </div>
          )}
        </div>
      </div>

      {/* ---------------- Modals ---------------- */}
      <AnimatePresence>
        {hireTarget && (
          <HireConfirmModal driver={hireTarget}
            isPending={hireMutation.isPending}
            onConfirm={() => hireMutation.mutate(hireTarget.id)}
            onClose={() => setHireTarget(null)} />
        )}
        {profileTarget && (
          <DriverProfileModal driver={profileTarget}
            isMyDriver={tab === 'mine'}
            onHire={tab === 'hire' ? (d) => { setProfileTarget(null); setHireTarget(d) } : null}
            onClose={() => setProfileTarget(null)} />
        )}
        {showAddPrivate && (
          <AddPrivateDriverModal
            isSaving={addPrivateMutation.isPending}
            onSave={(fd) => addPrivateMutation.mutate(fd)}
            onClose={() => setShowAddPrivate(false)} />
        )}
        {assignTarget && (
          <AssignVehicleModal
            driverId={assignTarget.id}
            driverName={assignTarget.name}
            currentVehicleId={assignTarget.assigned_vehicle_id}
            vehicles={vehicles}
            isSaving={assignMutation.isPending}
            onAssign={(id, data) => assignMutation.mutate({ id, data })}
            onClose={() => setAssignTarget(null)} />
        )}
      </AnimatePresence>
    </div>
  )
}
