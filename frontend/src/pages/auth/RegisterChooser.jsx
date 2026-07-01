import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Truck, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ROLES } from '@/constants/registerRoles'

export default function RegisterChooser() {
  const { t } = useTranslation()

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
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('auth.register.chooseTitle')}</h1>
          <p className="text-gray-500 mt-1">{t('auth.register.chooseSubtitle')}</p>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          {ROLES.map((role, i) => (
            <motion.div
              key={role.value}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Link
                to={`/register/${role.slug}`}
                className="group block h-full bg-white rounded-2xl border-2 border-gray-100 hover:border-orange-500 hover:shadow-md p-6 text-center transition-all"
              >
                <div className="text-4xl mb-3">{role.icon}</div>
                <div className="text-base font-semibold text-gray-900">{t(role.labelKey)}</div>
                <div className="text-xs text-gray-500 mt-1">{t(role.descKey)}</div>
                <div className="inline-flex items-center gap-1 text-sm font-medium text-orange-500 mt-4 group-hover:gap-2 transition-all">
                  {t('common.getStarted')}
                  <ChevronRight size={15} />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>

        <p className="mt-8 text-center text-sm text-gray-500">
          {t('auth.register.haveAccount')}{' '}
          <Link to="/login" className="text-orange-500 font-semibold hover:text-orange-600">{t('auth.register.signIn')}</Link>
        </p>
      </motion.div>
    </div>
  )
}
