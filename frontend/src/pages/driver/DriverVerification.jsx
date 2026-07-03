import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { ShieldCheck, Clock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { driverAPI } from '@/services/api'
import VerificationWizard from '@/components/driver/VerificationWizard'

export default function DriverVerification() {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: ['driver-profile'],
    queryFn: driverAPI.getProfile,
  })
  const driver = data?.data?.data
  const status = driver?.verification_status
  // Editing is only allowed while pending or rejected; under_review / approved are read-only.
  const locked = status === 'under_review' || status === 'approved'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-gray-900">{t('driver.verification.title')}</h1>
        <p className="text-gray-500 text-sm mt-1">{t('driver.verification.subtitle')}</p>
      </div>

      {isLoading ? (
        <div className="grid lg:grid-cols-[1fr_260px] gap-6">
          <div className="space-y-4">
            <div className="h-12 skeleton rounded-xl" />
            <div className="h-96 skeleton rounded-2xl" />
          </div>
          <div className="h-96 skeleton rounded-2xl" />
        </div>
      ) : locked ? (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center max-w-lg mx-auto">
          <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 ${status === 'approved' ? 'bg-green-50' : 'bg-blue-50'}`}>
            {status === 'approved'
              ? <ShieldCheck size={30} className="text-green-500" />
              : <Clock size={30} className="text-blue-500" />}
          </div>
          <h2 className="font-heading font-semibold text-gray-900 text-lg">
            {status === 'approved' ? t('driver.verification.bannerApprovedTitle') : t('driver.verification.wizard.lockedTitle')}
          </h2>
          <p className="text-sm text-gray-500 mt-1.5">
            {status === 'approved' ? t('driver.verification.wizard.lockedApproved') : t('driver.verification.wizard.lockedReview')}
          </p>
        </motion.div>
      ) : (
        <VerificationWizard driver={driver} />
      )}
    </div>
  )
}
