import { useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Truck, Eye, EyeOff, Loader2, CheckCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { authAPI } from '@/services/api'
import toast from 'react-hot-toast'

export default function ResetPasswordPage() {
  const { t } = useTranslation()
  const [showPw, setShowPw] = useState(false)
  const [done, setDone] = useState(false)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const schema = z.object({
    password: z.string().min(8, t('auth.validation.passwordMin')),
    confirm_password: z.string(),
  }).refine((d) => d.password === d.confirm_password, { message: t('auth.validation.passwordsMismatch'), path: ['confirm_password'] })
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) })

  const onSubmit = async (data) => {
    try {
      await authAPI.resetPassword({ token: params.get('token'), password: data.password, confirm_password: data.confirm_password })
      setDone(true)
      setTimeout(() => navigate('/login'), 3000)
    } catch (err) {
      toast.error(err.response?.data?.error?.message || t('auth.reset.failed'))
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
            <Truck size={18} className="text-white" />
          </div>
          <span className="font-heading font-bold text-lg text-gray-900">Fleetora</span>
        </div>

        {done ? (
          <div className="text-center py-4">
            <CheckCircle size={40} className="text-green-500 mx-auto mb-3" />
            <h2 className="font-heading font-bold text-gray-900 text-xl mb-2">{t('auth.reset.done')}</h2>
            <p className="text-gray-500 text-sm">{t('auth.reset.redirecting')}</p>
          </div>
        ) : (
          <>
            <h2 className="text-xl font-heading font-bold text-gray-900 mb-1">{t('auth.reset.title')}</h2>
            <p className="text-gray-500 text-sm mb-6">{t('auth.reset.subtitle')}</p>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">{t('auth.reset.newPassword')}</label>
                <div className="relative">
                  <input {...register('password')} type={showPw ? 'text' : 'password'}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm pr-10" />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400">
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">{t('auth.reset.confirmPassword')}</label>
                <input {...register('confirm_password')} type="password"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm" />
                {errors.confirm_password && <p className="mt-1 text-xs text-red-500">{errors.confirm_password.message}</p>}
              </div>
              <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3.5 flex items-center justify-center gap-2">
                {isSubmitting && <Loader2 size={16} className="animate-spin" />}
                {t('auth.reset.resetPassword')}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
