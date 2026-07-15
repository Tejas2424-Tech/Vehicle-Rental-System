/**
 * The fleet-owner pricing sheet: reference defaults → operating costs → commission & buffer →
 * manual override → distance slabs, with a live cost → rate → profit preview.
 *
 * Controlled by the host page (Add Vehicle / Edit Vehicle), which owns the state and saves it with
 * its own submit button — so this renders no Save/Reset of its own, and no vehicle selector (Add
 * Vehicle has no vehicle yet). The preview comes from the backend engine, the single source of truth.
 */
import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Fuel, Wrench, UserCog, Layers, Percent, Calculator,
  Plus, Trash2, Sparkles, Lock, Info,
} from 'lucide-react'
import { pricingAPI } from '@/services/api'
import { referenceToPricingInputs, referencePayloadSuffix } from '@/utils/pricing'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'

const TRIP_TYPES = [
  { value: 'local', label: 'Local' },
  { value: 'intercity', label: 'Intercity' },
  { value: 'long_haul', label: 'Long Haul' },
]

export const EMPTY_PRICING = {
  fuel_cost_per_day: 0, driver_bata_per_day: 0, maintenance_per_day: 0, misc_cost_per_day: 0,
  base_rate_per_km: 0, commission_type: 'percentage', owner_commission_percentage: 0,
  owner_commission_flat: 0, toll_permit_buffer_percentage: 0, toll_permit_buffer_flat: 0,
  is_manual_override: false, manual_customer_rate_per_day: '', manual_override_reason: '',
  distance_slabs: [],
}

/** Map a saved pricing sheet from the API onto this form's shape. */
export const pricingFromApi = (p) => ({
  ...EMPTY_PRICING,
  ...p,
  manual_customer_rate_per_day: p.manual_customer_rate_per_day ?? '',
  distance_slabs: p.distance_slabs || [],
})

/** Shape the form for PATCH /vehicles/my/<id>/pricing/. */
export const buildPricingPayload = (form) => ({
  ...form,
  manual_customer_rate_per_day: form.is_manual_override
    ? (form.manual_customer_rate_per_day || 0) : null,
  distance_slabs: form.distance_slabs.map((s) => ({
    trip_type: s.trip_type,
    min_km: s.min_km || 0,
    max_km: s.max_km === '' || s.max_km == null ? null : s.max_km,
    rate_per_km: s.rate_per_km || 0,
    commission_percentage: s.commission_percentage === '' ? null : s.commission_percentage,
  })),
})

const money = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

function Field({ label, icon: Icon, children, hint }) {
  return (
    <label className="block">
      <span className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1.5">
        {Icon && <Icon size={14} className="text-gray-400" />}{label}
      </span>
      {children}
      {hint && <span className="block text-xs text-gray-400 mt-1">{hint}</span>}
    </label>
  )
}

function NumInput({ value, onChange, prefix = '₹', ...props }) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">{prefix}</span>
      <input
        type="number" min="0" step="0.01" value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full pl-7 pr-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 outline-none text-sm"
        {...props}
      />
    </div>
  )
}

function Row({ label, value, big, highlight, green }) {
  return (
    <div className="flex items-center justify-between">
      <span className={`text-gray-500 ${big ? 'font-medium text-gray-700' : ''}`}>{label}</span>
      <span className={`font-semibold ${big ? 'text-lg' : ''} ${highlight ? 'text-orange-600' : green ? 'text-green-600' : 'text-gray-900'}`}>
        {value}
      </span>
    </div>
  )
}

export default function VehiclePricingForm({ value: form, onChange, preview, onPreviewChange }) {
  const { t } = useTranslation()

  const { data: defaultsRes } = useQuery({
    queryKey: ['pricing-defaults'],
    queryFn: () => pricingAPI.getDefaults(),
  })
  const defaults = defaultsRes?.data?.data || []

  const { data: configRes } = useQuery({
    queryKey: ['pricing-config'],
    queryFn: () => pricingAPI.getConfig(),
  })
  const config = configRes?.data?.data

  const set = (key, val) => onChange({ ...form, [key]: val })

  // Live preview — debounced call to the backend engine (single source of truth).
  useEffect(() => {
    const payload = {
      fuel_cost_per_day: form.fuel_cost_per_day || 0,
      driver_bata_per_day: form.driver_bata_per_day || 0,
      maintenance_per_day: form.maintenance_per_day || 0,
      misc_cost_per_day: form.misc_cost_per_day || 0,
      commission_type: form.commission_type,
      owner_commission_percentage: form.owner_commission_percentage || 0,
      owner_commission_flat: form.owner_commission_flat || 0,
      toll_permit_buffer_percentage: form.toll_permit_buffer_percentage || 0,
      toll_permit_buffer_flat: form.toll_permit_buffer_flat || 0,
      is_manual_override: form.is_manual_override,
      manual_customer_rate_per_day: form.is_manual_override ? (form.manual_customer_rate_per_day || 0) : null,
    }
    const id = setTimeout(() => {
      pricingAPI.preview(payload)
        .then((r) => onPreviewChange(r.data.data))
        .catch(() => onPreviewChange(null))
    }, 350)
    return () => clearTimeout(id)
  }, [form, onPreviewChange])

  const applyDefault = (code) => {
    const d = defaults.find((x) => x.code === code)
    if (!d) return
    onChange({ ...form, ...referenceToPricingInputs(d), is_manual_override: false })
    if (d.is_custom) {
      toast(t('fleetPricing.customApplied', {
        defaultValue: `${d.label} is custom-rated — enter your own costs below.`, label: d.label,
      }))
    } else {
      toast.success(t('fleetPricing.defaultsApplied', {
        defaultValue: `Loaded reference defaults from ${d.label}`, label: d.label,
      }))
    }
  }

  const addSlab = () => onChange({
    ...form,
    distance_slabs: [...form.distance_slabs, { trip_type: 'local', min_km: 0, max_km: '', rate_per_km: 0, commission_percentage: '' }],
  })
  const updateSlab = (i, key, val) => {
    const slabs = [...form.distance_slabs]
    slabs[i] = { ...slabs[i], [key]: val }
    onChange({ ...form, distance_slabs: slabs })
  }
  const removeSlab = (i) => onChange({
    ...form, distance_slabs: form.distance_slabs.filter((_, x) => x !== i),
  })

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6">
      <div className="space-y-6">
        {/* Reference defaults */}
        <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-2xl border border-orange-100 p-4">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles size={16} className="text-orange-500" />
            <span className="text-sm font-semibold text-gray-800">
              {t('fleetPricing.referenceDefaults', { defaultValue: 'Load reference defaults' })}
            </span>
          </div>
          <p className="text-xs text-gray-500 mb-3">
            {t('fleetPricing.referenceHint', {
              defaultValue: 'Pre-fill from the transport rate card, then fine-tune. These are suggestions only.',
            })}
          </p>
          <select
            onChange={(e) => e.target.value && applyDefault(e.target.value)}
            value=""
            className="w-full px-3 py-2 rounded-lg border border-orange-200 bg-white text-sm outline-none focus:ring-2 focus:ring-orange-500/40"
          >
            <option value="">{t('fleetPricing.chooseReference', { defaultValue: 'Choose a reference vehicle…' })}</option>
            {defaults.map((d) => (
              <option key={d.code} value={d.code}>
                {d.label}{referencePayloadSuffix(d)}
                {d.is_custom
                  ? ` — ${t('fleetPricing.customRate', { defaultValue: 'Custom — set your own rate' })}`
                  : ` — owner ${money(d.owner_cost_per_day)}/day → customer ${money(d.suggested_customer_rate_per_day)}/day`}
              </option>
            ))}
          </select>
        </div>

        {/* Operating costs */}
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Fuel size={16} className="text-gray-400" />
            {t('fleetPricing.operatingCosts', { defaultValue: 'Operating costs (per day)' })}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t('fleetPricing.fuel', { defaultValue: 'Fuel / day' })} icon={Fuel}>
              <NumInput value={form.fuel_cost_per_day} onChange={(v) => set('fuel_cost_per_day', v)} />
            </Field>
            <Field label={t('fleetPricing.maintenance', { defaultValue: 'Maintenance / day' })} icon={Wrench}>
              <NumInput value={form.maintenance_per_day} onChange={(v) => set('maintenance_per_day', v)} />
            </Field>
            <Field label={t('fleetPricing.misc', { defaultValue: 'Misc (EMI, insurance…) / day' })} icon={Layers}>
              <NumInput value={form.misc_cost_per_day} onChange={(v) => set('misc_cost_per_day', v)} />
            </Field>
            <Field
              label={t('fleetPricing.driverBata', { defaultValue: 'Driver bata / day' })}
              icon={UserCog}
              hint={t('fleetPricing.driverHint', { defaultValue: 'Included in the daily rate.' })}
            >
              <NumInput value={form.driver_bata_per_day} onChange={(v) => set('driver_bata_per_day', v)} />
            </Field>
          </div>
        </section>

        {/* Commission + buffer */}
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Percent size={16} className="text-gray-400" />
            {t('fleetPricing.commissionBuffer', { defaultValue: 'Your commission & buffer' })}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t('fleetPricing.commissionType', { defaultValue: 'Commission type' })}>
              <select
                value={form.commission_type} onChange={(e) => set('commission_type', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-orange-500/40"
              >
                <option value="percentage">{t('fleetPricing.percentage', { defaultValue: 'Percentage of cost' })}</option>
                <option value="flat">{t('fleetPricing.flat', { defaultValue: 'Flat amount / day' })}</option>
              </select>
            </Field>
            {form.commission_type === 'percentage' ? (
              <Field label={t('fleetPricing.commissionPct', { defaultValue: 'Commission %' })}>
                <NumInput prefix="%" value={form.owner_commission_percentage} onChange={(v) => set('owner_commission_percentage', v)} />
              </Field>
            ) : (
              <Field label={t('fleetPricing.commissionFlat', { defaultValue: 'Commission ₹ / day' })}>
                <NumInput value={form.owner_commission_flat} onChange={(v) => set('owner_commission_flat', v)} />
              </Field>
            )}
            <Field label={t('fleetPricing.bufferPct', { defaultValue: 'Toll/permit buffer %' })}>
              <NumInput prefix="%" value={form.toll_permit_buffer_percentage} onChange={(v) => set('toll_permit_buffer_percentage', v)} />
            </Field>
            <Field label={t('fleetPricing.bufferFlat', { defaultValue: 'Toll/permit buffer ₹ / day' })}>
              <NumInput value={form.toll_permit_buffer_flat} onChange={(v) => set('toll_permit_buffer_flat', v)} />
            </Field>
            <Field label={t('fleetPricing.baseKm', { defaultValue: 'Base rate / km' })}>
              <NumInput value={form.base_rate_per_km} onChange={(v) => set('base_rate_per_km', v)} />
            </Field>
          </div>
        </section>

        {/* Manual override */}
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox" checked={form.is_manual_override}
              onChange={(e) => set('is_manual_override', e.target.checked)}
              className="w-4 h-4 rounded accent-orange-500"
            />
            <span className="font-semibold text-gray-900 flex items-center gap-2">
              <Lock size={15} className="text-gray-400" />
              {t('fleetPricing.manualOverride', { defaultValue: 'Set customer rate manually' })}
            </span>
          </label>
          <p className="text-xs text-gray-500 mt-1 ml-7">
            {t('fleetPricing.manualHint', {
              defaultValue: 'Override the auto-generated rate with your own price/day.',
            })}
          </p>
          {form.is_manual_override && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 ml-7">
              <Field label={t('fleetPricing.manualRate', { defaultValue: 'Customer rate / day' })}>
                <NumInput value={form.manual_customer_rate_per_day} onChange={(v) => set('manual_customer_rate_per_day', v)} />
              </Field>
              <Field label={t('fleetPricing.manualReason', { defaultValue: 'Reason (optional)' })}>
                <input
                  type="text" value={form.manual_override_reason || ''}
                  onChange={(e) => set('manual_override_reason', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-orange-500/40"
                />
              </Field>
            </div>
          )}
        </section>

        {/* Distance slabs */}
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <Layers size={16} className="text-gray-400" />
              {t('fleetPricing.distanceSlabs', { defaultValue: 'Distance slabs' })}
            </h3>
            <button type="button" onClick={addSlab} className="inline-flex items-center gap-1 text-sm text-orange-600 font-medium hover:text-orange-700">
              <Plus size={15} />{t('fleetPricing.addSlab', { defaultValue: 'Add slab' })}
            </button>
          </div>
          {form.distance_slabs.length === 0 && (
            <p className="text-sm text-gray-400">{t('fleetPricing.noSlabs', { defaultValue: 'No distance slabs. Bookings use the base per-km rate.' })}</p>
          )}
          <div className="space-y-2">
            {form.distance_slabs.map((s, i) => (
              <div key={i} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end bg-gray-50 rounded-xl p-3">
                <label className="text-xs text-gray-500 col-span-2 sm:col-span-1">
                  {t('fleetPricing.tripType', { defaultValue: 'Trip type' })}
                  <select value={s.trip_type} onChange={(e) => updateSlab(i, 'trip_type', e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-gray-200 text-sm bg-white">
                    {TRIP_TYPES.map((tt) => <option key={tt.value} value={tt.value}>{tt.label}</option>)}
                  </select>
                </label>
                <label className="text-xs text-gray-500">
                  {t('fleetPricing.minKm', { defaultValue: 'Min km' })}
                  <input type="number" min="0" value={s.min_km} onChange={(e) => updateSlab(i, 'min_km', e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-gray-200 text-sm" />
                </label>
                <label className="text-xs text-gray-500">
                  {t('fleetPricing.maxKm', { defaultValue: 'Max km' })}
                  <input type="number" min="0" placeholder="∞" value={s.max_km ?? ''} onChange={(e) => updateSlab(i, 'max_km', e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-gray-200 text-sm" />
                </label>
                <label className="text-xs text-gray-500">
                  {t('fleetPricing.ratePerKm', { defaultValue: '₹/km' })}
                  <input type="number" min="0" step="0.01" value={s.rate_per_km} onChange={(e) => updateSlab(i, 'rate_per_km', e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-gray-200 text-sm" />
                </label>
                <label className="text-xs text-gray-500">
                  {t('fleetPricing.slabCommission', { defaultValue: 'Comm %' })}
                  <input type="number" min="0" step="0.01" placeholder="—" value={s.commission_percentage ?? ''} onChange={(e) => updateSlab(i, 'commission_percentage', e.target.value)}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-gray-200 text-sm" />
                </label>
                <button type="button" onClick={() => removeSlab(i)} className="text-red-500 hover:text-red-600 justify-self-start sm:justify-self-center pb-1.5">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Live preview */}
      <div className="space-y-4">
        <div className="sticky top-4 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Calculator size={16} className="text-orange-500" />
            {t('fleetPricing.livePreview', { defaultValue: 'Live preview' })}
          </h3>

          <div className="space-y-2.5 text-sm">
            <Row label={t('fleetPricing.operatingCost', { defaultValue: 'Operating cost/day (incl. driver)' })} value={money(preview?.operating_cost_per_day)} />
            <Row label={t('fleetPricing.driverIncluded', { defaultValue: 'of which driver/day' })} value={money(preview?.driver_bata_per_day)} />
            <Row label={t('fleetPricing.commission', { defaultValue: 'Your commission/day' })} value={money(preview?.commission_per_day)} />
            <Row label={t('fleetPricing.buffer', { defaultValue: 'Toll/permit buffer/day' })} value={money(preview?.buffer_per_day)} />
            <div className="border-t border-dashed border-gray-200 my-2" />
            <Row
              label={t('fleetPricing.customerRate', { defaultValue: 'Customer rate/day (driver included)' })}
              value={money(preview?.customer_rate_per_day)} big highlight
            />
            <Row
              label={t('fleetPricing.yourProfit', { defaultValue: 'Your profit/day' })}
              value={money(preview?.owner_profit_per_day)} green
            />
          </div>

          {config && (
            <div className="mt-4 flex items-start gap-2 text-xs text-gray-400 bg-gray-50 rounded-lg p-2.5">
              <Info size={13} className="mt-0.5 shrink-0" />
              <span>
                {t('fleetPricing.gstNote', {
                  defaultValue: `At booking, GST ${config.gst_percent}% and platform fee ${config.platform_commission_percent}% apply on top.`,
                  gst: config.gst_percent, fee: config.platform_commission_percent,
                })}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
