import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { Truck, Eye, EyeOff, Mail, Lock, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/AuthContext'
import toast from 'react-hot-toast'

export default function LoginPage() {
  const { t } = useTranslation()
  const [showPassword, setShowPassword] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const from = location.state?.from || null

  const schema = z.object({
    email: z.string().email(t('auth.validation.emailValid')),
    password: z.string().min(1, t('auth.validation.passwordRequired')),
  })

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (data) => {
    try {
      const user = await login(data.email, data.password)
      toast.success(t('auth.login.success'))
      const redirect = from || {
        customer: '/dashboard',
        business: '/dashboard',
        fleet_owner: '/fleet-owner/dashboard',
        driver: '/driver/dashboard',
        admin: '/admin/dashboard',
        super_admin: '/admin/dashboard',
      }[user.role] || '/dashboard'
      navigate(redirect, { replace: true })
    } catch (err) {
      const msg = err.response?.data?.error?.message || t('auth.login.failed')
      toast.error(msg)
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel */}
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-slate-900 to-slate-800 items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: 'radial-gradient(circle at 25px 25px, rgba(249,115,22,0.4) 2px, transparent 0)',
          backgroundSize: '50px 50px'
        }} />
        <div className="relative z-10 text-center">
          <div className="w-20 h-20 bg-orange-500 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-2xl">
            <Truck size={40} className="text-white" />
          </div>
          <h1 className="text-4xl font-heading font-bold text-white mb-4">Fleetora</h1>
          <p className="text-slate-400 text-lg max-w-sm mx-auto leading-relaxed">
            {t('auth.tagline')}
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4 text-center">
            {[
              { label: '12,500+', desc: t('auth.stats.vehicles') },
              { label: '3,200+', desc: t('auth.stats.fleetOwners') },
              { label: '150+', desc: t('auth.stats.cities') },
              { label: '85,000+', desc: t('auth.stats.rentalsDone') },
            ].map((s) => (
              <div key={s.label} className="bg-white/5 rounded-xl p-4 border border-white/10">
                <div className="text-xl font-bold text-orange-400">{s.label}</div>
                <div className="text-xs text-slate-400 mt-1">{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-white">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
              <Truck size={18} className="text-white" />
            </div>
            <span className="font-heading font-bold text-xl text-gray-900">Fleetora</span>
          </div>

          <h2 className="text-2xl font-heading font-bold text-gray-900 mb-1">{t('auth.login.welcomeBack')}</h2>
          <p className="text-gray-500 mb-8">{t('auth.login.subtitle')}</p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('auth.login.emailLabel')}</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  {...register('email')}
                  type="email"
                  placeholder={t('auth.login.emailPlaceholder')}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm transition-all"
                />
              </div>
              {errors.email && <p className="mt-1.5 text-xs text-red-500">{errors.email.message}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-gray-700">{t('auth.login.passwordLabel')}</label>
                <Link to="/forgot-password" className="text-xs text-orange-500 hover:text-orange-600">
                  {t('auth.login.forgotPassword')}
                </Link>
              </div>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && <p className="mt-1.5 text-xs text-red-500">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary w-full flex items-center justify-center gap-2 py-3.5"
            >
              {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : null}
              {isSubmitting ? t('auth.login.signingIn') : t('auth.login.signIn')}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500">
            {t('auth.login.noAccount')}{' '}
            <Link to="/register" className="text-orange-500 font-semibold hover:text-orange-600">
              {t('auth.login.createAccount')}
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  )
}
