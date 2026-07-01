import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Home, ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function NotFoundPage({ variant }) {
  const { t } = useTranslation()
  const isUnauthorized = variant === 'unauthorized'
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-md"
      >
        <div className="text-8xl font-heading font-black text-gradient mb-4">{isUnauthorized ? '403' : '404'}</div>
        <div className="text-5xl mb-6">{isUnauthorized ? '🔒' : '🚛'}</div>
        <h1 className="text-2xl font-heading font-bold text-gray-900 mb-3">
          {isUnauthorized ? t('unauthorized.title', 'Access denied') : t('notFound.title')}
        </h1>
        <p className="text-gray-500 mb-8">
          {isUnauthorized
            ? t('unauthorized.desc', "You don't have permission to view this page with your account role.")
            : t('notFound.desc')}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/" className="btn-primary px-6 py-3 flex items-center justify-center gap-2">
            <Home size={16} /> {t('notFound.home')}
          </Link>
          <button onClick={() => window.history.back()}
            className="btn-outline px-6 py-3 flex items-center justify-center gap-2">
            <ArrowLeft size={16} /> {t('notFound.goBack')}
          </button>
        </div>
      </motion.div>
    </div>
  )
}
