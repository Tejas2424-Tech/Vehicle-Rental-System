import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Truck, Mail, Loader2, ArrowLeft, CheckCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { authAPI } from '@/services/api'
import toast from 'react-hot-toast'

export default function ForgotPasswordPage() {
  const { t } = useTranslation()
  const [sent, setSent] = useState(false)
  const schema = z.object({ email: z.string().email(t('auth.validation.emailInvalid')) })
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) })

  const onSubmit = async (data) => {
    try {
      await authAPI.forgotPassword(data)
      setSent(true)
    } catch {
      toast.error(t('auth.forgot.error'))
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-6">
            <div className="w-9 h-9 bg-orange-500 rounded-xl flex items-center justify-center">
              <Truck size={20} className="text-white" />
            </div>
            <span className="font-heading font-bold text-xl text-gray-900">Fleetora</span>
          </Link>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
          {sent ? (
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle size={32} className="text-green-600" />
              </div>
              <h2 className="text-xl font-heading font-bold text-gray-900 mb-2">{t('auth.forgot.checkEmail')}</h2>
              <p className="text-gray-500 text-sm">{t('auth.forgot.checkEmailDesc')}</p>
              <Link to="/login" className="inline-block mt-6 btn-primary px-8 py-3">{t('auth.forgot.backToLogin')}</Link>
            </div>
          ) : (
            <>
              <h2 className="text-2xl font-heading font-bold text-gray-900 mb-1">{t('auth.forgot.title')}</h2>
              <p className="text-gray-500 text-sm mb-6">{t('auth.forgot.subtitle')}</p>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input {...register('email')} type="email" placeholder={t('auth.forgot.emailPlaceholder')}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm" />
                  </div>
                  {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
                </div>
                <button type="submit" disabled={isSubmitting} className="btn-primary w-full flex items-center justify-center gap-2 py-3.5">
                  {isSubmitting && <Loader2 size={16} className="animate-spin" />}
                  {t('auth.forgot.sendReset')}
                </button>
              </form>
              <Link to="/login" className="flex items-center gap-2 justify-center mt-4 text-sm text-gray-500 hover:text-orange-500">
                <ArrowLeft size={14} /> {t('auth.forgot.backToLogin')}
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
