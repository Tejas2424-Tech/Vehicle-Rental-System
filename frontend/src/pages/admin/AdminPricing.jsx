import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { IndianRupee, Percent, Save, Table2, Info } from 'lucide-react'
import { pricingAPI } from '@/services/api'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'

const money = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

export default function AdminPricing() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [gst, setGst] = useState('')
  const [fee, setFee] = useState('')

  const { data: configRes } = useQuery({
    queryKey: ['pricing-config'],
    queryFn: () => pricingAPI.getConfig(),
  })
  const config = configRes?.data?.data

  useEffect(() => {
    if (config) {
      setGst(config.gst_percent)
      setFee(config.platform_commission_percent)
    }
  }, [config])

  const { data: defaultsRes } = useQuery({
    queryKey: ['pricing-defaults'],
    queryFn: () => pricingAPI.getDefaults(),
  })
  const defaults = defaultsRes?.data?.data || []

  const saveConfig = useMutation({
    mutationFn: () => pricingAPI.updateConfig({
      gst_rate: (Number(gst) / 100).toFixed(4),
      platform_commission_rate: (Number(fee) / 100).toFixed(4),
    }),
    onSuccess: () => {
      toast.success(t('adminPricing.saved', { defaultValue: 'Platform pricing updated.' }))
      qc.invalidateQueries({ queryKey: ['pricing-config'] })
    },
    onError: (e) => toast.error(e?.response?.data?.error?.message || 'Update failed.'),
  })

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <IndianRupee className="text-orange-500" />
          {t('adminPricing.title', { defaultValue: 'Pricing Configuration' })}
        </h1>
        <p className="text-gray-500 mt-1 text-sm">
          {t('adminPricing.subtitle', {
            defaultValue: 'Platform-wide GST and commission, plus the reference rate card used to pre-fill owner pricing.',
          })}
        </p>
      </div>

      {/* Platform config */}
      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Percent size={16} className="text-gray-400" />
          {t('adminPricing.platformKnobs', { defaultValue: 'Platform charges' })}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
          <label className="block">
            <span className="text-sm font-medium text-gray-700 mb-1.5 block">
              {t('adminPricing.gst', { defaultValue: 'GST %' })}
            </span>
            <input type="number" min="0" step="0.01" value={gst} onChange={(e) => setGst(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-orange-500/40" />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-gray-700 mb-1.5 block">
              {t('adminPricing.platformFee', { defaultValue: 'Platform commission %' })}
            </span>
            <input type="number" min="0" step="0.01" value={fee} onChange={(e) => setFee(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-orange-500/40" />
          </label>
        </div>
        <div className="mt-4 flex items-start gap-2 text-xs text-gray-400 bg-gray-50 rounded-lg p-2.5 max-w-lg">
          <Info size={13} className="mt-0.5 shrink-0" />
          <span>{t('adminPricing.note', {
            defaultValue: 'These replace the old hardcoded GST_RATE / PLATFORM_COMMISSION_RATE and apply to every new quote instantly.',
          })}</span>
        </div>
        <button onClick={() => saveConfig.mutate()} disabled={saveConfig.isPending}
          className="mt-5 inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-medium px-5 py-2.5 rounded-xl text-sm">
          <Save size={15} />{t('adminPricing.save', { defaultValue: 'Save' })}
        </button>
      </section>

      {/* Reference rate card */}
      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Table2 size={16} className="text-gray-400" />
          {t('adminPricing.referenceCard', { defaultValue: 'Reference rate card (defaults)' })}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                <th className="py-2 pr-4 font-medium">{t('adminPricing.vehicle', { defaultValue: 'Vehicle' })}</th>
                <th className="py-2 px-3 font-medium">{t('adminPricing.payload', { defaultValue: 'Payload' })}</th>
                <th className="py-2 px-3 font-medium">₹/km</th>
                <th className="py-2 px-3 font-medium">{t('adminPricing.ownerCost', { defaultValue: 'Owner cost/day' })}</th>
                <th className="py-2 px-3 font-medium">{t('adminPricing.customerRate', { defaultValue: 'Customer/day' })}</th>
                <th className="py-2 px-3 font-medium">{t('adminPricing.profit', { defaultValue: 'Profit' })}</th>
                <th className="py-2 px-3 font-medium">{t('adminPricing.commission', { defaultValue: 'Comm %' })}</th>
                <th className="py-2 pl-3 font-medium">{t('adminPricing.bestUse', { defaultValue: 'Best use' })}</th>
              </tr>
            </thead>
            <tbody>
              {defaults.map((d) => {
                const custom = <span className="text-gray-400 italic">{t('adminPricing.custom', { defaultValue: 'Custom' })}</span>
                return (
                  <tr key={d.code} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="py-2.5 pr-4 font-medium text-gray-800">{d.label}</td>
                    <td className="py-2.5 px-3 text-gray-600">
                      {d.payload_label || (d.payload_tons ? `${Number(d.payload_tons)}T` : '—')}
                    </td>
                    <td className="py-2.5 px-3 text-gray-600">{d.is_custom ? custom : money(d.rate_per_km)}</td>
                    <td className="py-2.5 px-3 text-gray-600">{d.is_custom ? custom : money(d.owner_cost_per_day)}</td>
                    <td className="py-2.5 px-3 text-gray-900 font-medium">
                      {d.is_custom ? custom : money(d.suggested_customer_rate_per_day)}
                    </td>
                    <td className="py-2.5 px-3 text-green-600 font-medium">
                      {d.is_custom ? custom : money(d.suggested_profit_per_day)}
                    </td>
                    <td className="py-2.5 px-3 text-gray-600">
                      {d.is_custom ? custom : `${d.default_commission_percentage}%`}
                    </td>
                    <td className="py-2.5 pl-3 text-gray-500">{d.best_use}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
