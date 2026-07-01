import { useState } from 'react'
import { Link, useNavigate, useParams, Navigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { Truck, Eye, EyeOff, Mail, Lock, User, Phone, Loader2, ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/AuthContext'
import { slugToRole, roleMeta } from '@/constants/registerRoles'
import toast from 'react-hot-toast'

export default function RegisterPage() {
  const { t } = useTranslation()
  const [showPassword, setShowPassword] = useState(false)
  const { role: slug } = useParams()
  const role = slugToRole[slug]
  const { register: registerUser } = useAuth()
  const navigate = useNavigate()

  const schema = z.object({
    first_name: z.string().min(2, t('auth.validation.firstNameShort')),
    last_name: z.string().min(2, t('auth.validation.lastNameShort')),
    email: z.string().email(t('auth.validation.emailInvalid')),
    phone: z.string().min(10, t('auth.validation.phoneInvalid')).optional().or(z.literal('')),
    password: z.string().min(8, t('auth.validation.passwordMin')),
    confirm_password: z.string(),
  }).refine((d) => d.password === d.confirm_password, {
    message: t('auth.validation.passwordsMismatch'),
    path: ['confirm_password'],
  })

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  })

  // Unknown/missing role slug → send back to the chooser.
  if (!role) return <Navigate to="/register" replace />

  const meta = roleMeta[role]
  const roleLabel = t(meta.labelKey)

  const onSubmit = async (data) => {
    try {
      const { phone, ...rest } = data // keep confirm_password!
      const userData = { ...rest, role }
      if (phone && phone.trim()) {
        userData.phone = phone
      }
      const user = await registerUser(userData)
      toast.success(t('auth.register.success'))
      const redirect = {
        customer: '/dashboard',
        fleet_owner: '/fleet-owner/dashboard',
        driver: '/driver/dashboard',
        business: '/dashboard',
      }[user.role] || '/dashboard'
      navigate(redirect, { replace: true })
    } catch (err) {
      const errors = err.response?.data?.error?.details
      if (errors) {
        const errorEntries = Object.entries(errors)
        if (errorEntries.length > 0) {
          const [field, messages] = errorEntries[0]
          toast.error(`${field}: ${messages[0]}`)
        } else {
          toast.error(t('auth.register.failed'))
        }
      } else {
        toast.error(err.response?.data?.error?.message || t('auth.register.failed'))
      }
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl"
      >
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-6">
            <div className="w-9 h-9 bg-orange-500 rounded-xl flex items-center justify-center">
              <Truck size={20} className="text-white" />
            </div>
            <span className="font-heading font-bold text-xl text-gray-900">Fleetora</span>
          </Link>
          <div className="text-4xl mb-2">{meta.icon}</div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('auth.register.roleHeading', { role: roleLabel })}</h1>
          <p className="text-gray-500 mt-1">{t(meta.descKey)}</p>
          <Link to="/register" className="inline-flex items-center gap-1 text-sm text-orange-500 font-medium hover:text-orange-600 mt-3">
            <ArrowLeft size={14} /> {t('auth.register.differentType')}
          </Link>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Name */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('auth.register.firstName')}</label>
                <div className="relative">
                  <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input {...register('first_name')} type="text" placeholder="Ramesh"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm" />
                </div>
                {errors.first_name && <p className="mt-1 text-xs text-red-500">{errors.first_name.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('auth.register.lastName')}</label>
                <input {...register('last_name')} type="text" placeholder="Patel"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm" />
                {errors.last_name && <p className="mt-1 text-xs text-red-500">{errors.last_name.message}</p>}
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('auth.register.emailLabel')}</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input {...register('email')} type="email" placeholder="ramesh@example.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm" />
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('auth.register.phoneLabel')} <span className="text-gray-400">{t('auth.register.optional')}</span></label>
              <div className="relative">
                <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input {...register('phone')} type="tel" placeholder="+91 98765 43210"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm" />
              </div>
            </div>

            {/* Password */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('auth.register.password')}</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input {...register('password')} type={showPassword ? 'text' : 'password'} placeholder={t('auth.register.passwordPlaceholder')}
                    className="w-full pl-10 pr-10 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400">
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('auth.register.confirmPassword')}</label>
                <input {...register('confirm_password')} type="password" placeholder={t('auth.register.confirmPlaceholder')}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 text-sm" />
                {errors.confirm_password && <p className="mt-1 text-xs text-red-500">{errors.confirm_password.message}</p>}
              </div>
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full flex items-center justify-center gap-2 py-3.5">
              {isSubmitting && <Loader2 size={18} className="animate-spin" />}
              {isSubmitting ? t('auth.register.creating') : t('auth.register.createAccount')}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500">
            {t('auth.register.haveAccount')}{' '}
            <Link to="/login" className="text-orange-500 font-semibold hover:text-orange-600">{t('auth.register.signIn')}</Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
