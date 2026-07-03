import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight, ShieldCheck, Loader2, CheckCircle2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { driverAPI } from '@/services/api'
import VerificationStepper from './VerificationStepper'
import StepPersonalInfo from './StepPersonalInfo'
import DocumentUploadCard from './DocumentUploadCard'
import SelfieCapture from './SelfieCapture'
import ProgressRing from './ProgressRing'
import VerificationChecklist from './VerificationChecklist'
import VerificationTimeline from './VerificationTimeline'
import {
  IDENTITY_CARDS, CLEARANCE_CARDS, ALL_DOC_TYPES, indexDocs, allUploaded, slotStatus,
} from './verificationConfig'

export default function VerificationWizard({ driver }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [step, setStep] = useState(0)
  const [uploadingType, setUploadingType] = useState(null)
  const [declared, setDeclared] = useState(false)

  const docByType = indexDocs(driver?.documents)
  const uploadedCount = ALL_DOC_TYPES.filter((tp) => docByType[tp]).length
  const ready = allUploaded(docByType)
  const vStatus = driver?.verification_status
  const invalidate = () => {
    queryClient.invalidateQueries(['driver-profile'])
    queryClient.invalidateQueries(['driver-dashboard'])
  }

  const uploadMutation = useMutation({
    mutationFn: ({ documentType, file }) => {
      const fd = new FormData()
      fd.append('document_type', documentType)
      fd.append('document_file', file)
      return driverAPI.uploadDocument(fd)
    },
    onMutate: ({ documentType }) => setUploadingType(documentType),
    onSuccess: () => { invalidate(); toast.success(t('driver.verification.uploaded')) },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('driver.verification.uploadFailed')),
    onSettled: () => setUploadingType(null),
  })
  const deleteMutation = useMutation({
    mutationFn: (docId) => driverAPI.deleteDocument(docId),
    onSuccess: () => invalidate(),
    onError: (err) => toast.error(err.response?.data?.error?.message || t('driver.verification.uploadFailed')),
  })
  const submitMutation = useMutation({
    mutationFn: () => driverAPI.submitVerification(),
    onSuccess: () => { invalidate(); toast.success(t('driver.verification.submitted')) },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('driver.verification.submitFailed')),
  })

  const onUpload = (documentType, file) => uploadMutation.mutate({ documentType, file })
  const onDelete = (doc) => deleteMutation.mutate(doc.id)
  const cardProps = { docByType, verificationStatus: vStatus, onUpload, onDelete, uploadingType, locked: false }

  const L = (k, o) => t(`driver.verification.wizard.${k}`, o)

  const renderStep = () => {
    switch (step) {
      case 0:
        return <StepPersonalInfo driver={driver} onSaved={() => setStep(1)} />
      case 1:
        return (
          <div className="space-y-4">
            <h2 className="text-lg font-heading font-semibold text-gray-900">{L('identityTitle')}</h2>
            {IDENTITY_CARDS.map((card) => <DocumentUploadCard key={card.key} card={card} {...cardProps} />)}
          </div>
        )
      case 2:
        return (
          <div className="space-y-4">
            <h2 className="text-lg font-heading font-semibold text-gray-900">{L('clearancesTitle')}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {CLEARANCE_CARDS.map((card) => <DocumentUploadCard key={card.key} card={card} {...cardProps} />)}
            </div>
          </div>
        )
      case 3:
        return (
          <div className="space-y-4">
            <h2 className="text-lg font-heading font-semibold text-gray-900">{L('selfieTitle')}</h2>
            <SelfieCapture doc={docByType.selfie} verificationStatus={vStatus} onUpload={onUpload} onDelete={onDelete} uploading={uploadingType === 'selfie'} locked={false} />
          </div>
        )
      case 4:
        return (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-heading font-semibold text-gray-900">{L('reviewTitle')}</h2>
              <p className="text-sm text-gray-500 mt-0.5">{L('reviewHint')}</p>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {ALL_DOC_TYPES.map((tp) => {
                const doc = docByType[tp]
                const s = slotStatus(doc, vStatus)
                return (
                  <div key={tp} className="rounded-xl border border-gray-100 overflow-hidden bg-white">
                    <div className="h-20 bg-gray-50 flex items-center justify-center">
                      {doc ? (/\.pdf($|\?)/i.test(doc.document_file)
                        ? <span className="text-xs text-orange-600">PDF</span>
                        : <img src={doc.document_file} alt={tp} className="w-full h-full object-cover" />)
                        : <span className="text-[10px] text-gray-300 px-1 text-center">{L('statusMissing')}</span>}
                    </div>
                    <p className="text-[10px] text-gray-500 px-1.5 py-1 truncate">{t(`driverDocType.${tp}`)}</p>
                  </div>
                )
              })}
            </div>
            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-gray-200 cursor-pointer hover:bg-gray-50">
              <input type="checkbox" checked={declared} onChange={(e) => setDeclared(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-orange-500" />
              <span className="text-sm text-gray-600">{L('declaration')}</span>
            </label>
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div className="grid lg:grid-cols-[1fr_260px] gap-6">
      {/* Main column */}
      <div className="space-y-6 min-w-0">
        <VerificationStepper step={step} maxStepReached={4} onStepClick={setStep} />

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div key={step}
              initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}>
              {renderStep()}
            </motion.div>
          </AnimatePresence>

          {/* Nav (step 0 uses its own Save & Continue button) */}
          {step > 0 && (
            <div className="flex items-center justify-between mt-6 pt-5 border-t border-gray-50">
              <button type="button" onClick={() => setStep((s) => s - 1)}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">
                <ArrowLeft size={15} /> {L('back')}
              </button>
              {step < 4 ? (
                <button type="button" onClick={() => setStep((s) => s + 1)}
                  className="btn-primary px-6 py-2.5 text-sm flex items-center gap-1.5">
                  {L('next')} <ArrowRight size={15} />
                </button>
              ) : (
                <button type="button" onClick={() => submitMutation.mutate()}
                  disabled={!ready || !declared || submitMutation.isPending}
                  className="btn-primary px-6 py-2.5 text-sm flex items-center gap-2 disabled:opacity-50">
                  {submitMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
                  {submitMutation.isPending ? L('submitting') : L('submit')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sticky progress sidebar */}
      <aside className="lg:sticky lg:top-24 h-fit space-y-6 bg-white rounded-2xl border border-gray-100 shadow-sm p-5 order-first lg:order-last">
        <div className="flex flex-col items-center text-center">
          <ProgressRing value={uploadedCount} max={ALL_DOC_TYPES.length} />
          <p className="text-sm font-semibold text-gray-900 mt-3">{L('progressTitle')}</p>
          <p className="text-xs text-gray-500">{L('docsCompleted', { done: uploadedCount, total: ALL_DOC_TYPES.length })}</p>
          {ready && (
            <span className="mt-2 inline-flex items-center gap-1 text-xs text-green-600 font-medium">
              <CheckCircle2 size={13} /> {L('allUploaded')}
            </span>
          )}
        </div>
        <div className="border-t border-gray-50 pt-4">
          <VerificationChecklist docByType={docByType} verificationStatus={vStatus} />
        </div>
        <div className="border-t border-gray-50 pt-4">
          <VerificationTimeline driver={driver} />
        </div>
      </aside>
    </div>
  )
}
