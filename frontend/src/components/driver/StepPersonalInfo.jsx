import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { driverAPI, userAPI } from '@/services/api'

const field = 'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30'

export default function StepPersonalInfo({ driver, onSaved }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const { data: meData } = useQuery({ queryKey: ['me'], queryFn: userAPI.getMe })
  const me = meData?.data?.data

  const [form, setForm] = useState({
    full_name: driver?.user_detail?.full_name || '',
    phone: '',
    date_of_birth: driver?.date_of_birth || '',
    address: driver?.address || '',
    city: driver?.city || '',
    state: driver?.state || '',
    emergency_contact_name: driver?.emergency_contact_name || '',
    emergency_contact: driver?.emergency_contact || '',
    blood_group: driver?.blood_group || '',
    experience_years: driver?.experience_years ?? '',
    languages: Array.isArray(driver?.languages) ? driver.languages.join(', ') : '',
  })
  // Prefill name/phone once the /me payload arrives (has fields user_detail lacks).
  const [hydrated, setHydrated] = useState(false)
  if (me && !hydrated) {
    setHydrated(true)
    setForm((f) => ({
      ...f,
      full_name: f.full_name || [me.first_name, me.last_name].filter(Boolean).join(' '),
      phone: f.phone || me.phone || '',
    }))
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const save = useMutation({
    mutationFn: async () => {
      const [first, ...rest] = form.full_name.trim().split(' ')
      await userAPI.updateMe({ first_name: first, last_name: rest.join(' '), phone: form.phone })
      await driverAPI.updateProfile({
        date_of_birth: form.date_of_birth,
        address: form.address,
        city: form.city,
        state: form.state,
        emergency_contact_name: form.emergency_contact_name || null,
        emergency_contact: form.emergency_contact || null,
        blood_group: form.blood_group || null,
        experience_years: Number(form.experience_years) || 0,
        languages: form.languages.split(',').map((s) => s.trim()).filter(Boolean),
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['driver-profile'])
      queryClient.invalidateQueries(['me'])
      toast.success(t('driver.verification.wizard.personalSaved'))
      onSaved()
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('driver.verification.wizard.requiredFields')),
  })

  const submit = (e) => {
    e.preventDefault()
    const required = ['full_name', 'phone', 'date_of_birth', 'address', 'city', 'state']
    if (required.some((k) => !String(form[k]).trim())) {
      toast.error(t('driver.verification.wizard.requiredFields'))
      return
    }
    save.mutate()
  }

  const L = (k) => t(`driver.verification.wizard.${k}`)

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <h2 className="text-lg font-heading font-semibold text-gray-900">{L('personalTitle')}</h2>
        <p className="text-sm text-gray-500 mt-0.5">{L('personalHint')}</p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-medium text-gray-600">{L('fullName')} *</label>
          <input className={field} value={form.full_name} onChange={set('full_name')} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">{L('phone')} *</label>
          <input className={field} value={form.phone} onChange={set('phone')} placeholder="+91…" />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">{L('dob')} *</label>
          <input type="date" className={field} value={form.date_of_birth || ''} onChange={set('date_of_birth')} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">{L('bloodGroup')}</label>
          <input className={field} value={form.blood_group} onChange={set('blood_group')} placeholder="O+" />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-medium text-gray-600">{L('address')} *</label>
          <input className={field} value={form.address} onChange={set('address')} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">{L('city')} *</label>
          <input className={field} value={form.city} onChange={set('city')} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">{L('state')} *</label>
          <input className={field} value={form.state} onChange={set('state')} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">{L('emergencyName')}</label>
          <input className={field} value={form.emergency_contact_name} onChange={set('emergency_contact_name')} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">{L('emergencyPhone')}</label>
          <input className={field} value={form.emergency_contact} onChange={set('emergency_contact')} placeholder="+91…" />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">{L('experience')}</label>
          <input type="number" min="0" className={field} value={form.experience_years} onChange={set('experience_years')} />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">{L('languages')}</label>
          <input className={field} value={form.languages} onChange={set('languages')} placeholder="Hindi, English" />
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button type="submit" disabled={save.isPending}
          className="btn-primary px-6 py-2.5 text-sm flex items-center gap-2 disabled:opacity-50">
          {save.isPending ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />}
          {save.isPending ? L('saving') : L('saveContinue')}
        </button>
      </div>
    </form>
  )
}
