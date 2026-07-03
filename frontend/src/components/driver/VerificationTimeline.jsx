import { FileText, Upload, Clock, AlertTriangle, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')

/**
 * Verification history derived entirely from real timestamps on the driver +
 * its documents — no dedicated backend timeline model.
 */
export default function VerificationTimeline({ driver }) {
  const { t } = useTranslation()
  const docs = driver?.documents || []
  const status = driver?.verification_status
  const rejected = docs.filter((d) => d.status === 'rejected')

  const uploadedTimes = docs.map((d) => d.uploaded_at).filter(Boolean).sort()
  const lastRejectedAt = rejected.map((d) => d.verified_at).filter(Boolean).sort().slice(-1)[0]

  const events = []
  if (driver?.created_at) {
    events.push({ icon: FileText, cls: 'bg-gray-100 text-gray-500', title: t('driver.verification.wizard.tlCreated'), at: driver.created_at })
  }
  if (uploadedTimes.length) {
    events.push({ icon: Upload, cls: 'bg-blue-50 text-blue-600', title: t('driver.verification.wizard.tlUploaded'), at: uploadedTimes[uploadedTimes.length - 1] })
  }
  if (status === 'under_review') {
    events.push({ icon: Clock, cls: 'bg-amber-50 text-amber-600', title: t('driver.verification.wizard.tlUnderReview'), at: driver.updated_at })
  }
  if (rejected.length) {
    events.push({
      icon: AlertTriangle, cls: 'bg-red-50 text-red-600', title: t('driver.verification.wizard.tlChanges'), at: lastRejectedAt,
      note: rejected.map((d) => t(`driverDocType.${d.document_type}`)).join(', '),
    })
  }
  if (status === 'approved') {
    events.push({ icon: ShieldCheck, cls: 'bg-green-50 text-green-600', title: t('driver.verification.wizard.tlApproved'), at: driver.verified_at })
  }

  if (!events.length) return null

  return (
    <div>
      <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
        {t('driver.verification.wizard.timeline')}
      </h3>
      <div className="space-y-3">
        {events.map((e, i) => {
          const Icon = e.icon
          return (
            <div key={i} className="flex gap-3">
              <div className="relative flex flex-col items-center">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${e.cls}`}>
                  <Icon size={13} />
                </div>
                {i < events.length - 1 && <div className="w-0.5 flex-1 bg-gray-100 mt-1" style={{ minHeight: 12 }} />}
              </div>
              <div className="pb-1">
                <p className="text-sm font-medium text-gray-800 leading-tight">{e.title}</p>
                {e.note && <p className="text-xs text-red-500 mt-0.5">{e.note}</p>}
                {e.at && <p className="text-xs text-gray-400 mt-0.5">{fmt(e.at)}</p>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
