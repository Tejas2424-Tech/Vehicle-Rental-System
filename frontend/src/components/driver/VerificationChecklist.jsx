import { CheckCircle2, Circle, XCircle, Clock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ALL_DOC_TYPES, slotStatus } from './verificationConfig'

const ICON = {
  approved: { Icon: CheckCircle2, cls: 'text-green-500' },
  uploaded: { Icon: CheckCircle2, cls: 'text-blue-500' },
  under_review: { Icon: Clock, cls: 'text-amber-500' },
  rejected: { Icon: XCircle, cls: 'text-red-500' },
  missing: { Icon: Circle, cls: 'text-gray-300' },
}

/**
 * Sidebar checklist of the 8 required documents with per-doc status icons.
 */
export default function VerificationChecklist({ docByType, verificationStatus }) {
  const { t } = useTranslation()
  return (
    <div>
      <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
        {t('driver.verification.wizard.checklist')}
      </h3>
      <ul className="space-y-2">
        {ALL_DOC_TYPES.map((type) => {
          const status = slotStatus(docByType[type], verificationStatus)
          const { Icon, cls } = ICON[status] || ICON.missing
          return (
            <li key={type} className="flex items-center gap-2 text-sm">
              <Icon size={16} className={`flex-shrink-0 ${cls}`} />
              <span className={status === 'missing' ? 'text-gray-400' : 'text-gray-700'}>
                {t(`driverDocType.${type}`)}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
