import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  ShieldCheck, ShieldAlert, Clock, CheckCircle, XCircle, Loader2,
  Upload, FileText, RefreshCw,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { driverAPI } from '@/services/api'
import toast from 'react-hot-toast'

// The 8 mandatory document types, in the order they should appear.
const DOCUMENT_TYPES = [
  'aadhaar_front', 'aadhaar_back', 'pan',
  'license_front', 'license_back', 'selfie',
  'police_verification', 'medical_fitness',
]

const DOC_STATUS_STYLES = {
  approved: 'bg-green-50 text-green-700 border-green-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
}

function DocumentCard({ docType, doc, locked, onUpload, isUploading }) {
  const { t } = useTranslation()
  const fileRef = useRef(null)
  const [preview, setPreview] = useState(null)
  const [fileName, setFileName] = useState(null)

  const status = doc?.status
  const isApproved = status === 'approved'
  const isRejected = status === 'rejected'

  const handleSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'application/pdf']
    if (!allowed.includes(file.type)) {
      toast.error(t('driver.verification.invalidFile'))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t('driver.verification.fileTooLarge'))
      return
    }
    setFileName(file.name)
    setPreview(file.type.startsWith('image/') ? URL.createObjectURL(file) : null)
    onUpload(docType, file)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 bg-orange-50 rounded-xl flex items-center justify-center flex-shrink-0">
            <FileText size={16} className="text-orange-600" />
          </div>
          <p className="text-sm font-medium text-gray-900 leading-tight">
            {t(`driverDocType.${docType}`)}
          </p>
        </div>
        {status && (
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium border flex-shrink-0 ${DOC_STATUS_STYLES[status] || ''}`}>
            {t(`driver.verification.docStatus.${status}`, { defaultValue: status })}
          </span>
        )}
      </div>

      {/* Preview */}
      <div className="h-32 rounded-xl bg-gray-50 border border-gray-100 overflow-hidden flex items-center justify-center">
        {preview ? (
          <img src={preview} alt={fileName} className="w-full h-full object-cover" />
        ) : doc?.document_file ? (
          /\.pdf($|\?)/i.test(doc.document_file)
            ? <a href={doc.document_file} target="_blank" rel="noreferrer" className="text-orange-600 text-sm flex items-center gap-1"><FileText size={16} /> {t('driver.verification.viewFile')}</a>
            : <img src={doc.document_file} alt={docType} className="w-full h-full object-cover" />
        ) : (
          <span className="text-gray-300 text-xs">{t('driver.verification.notUploaded')}</span>
        )}
      </div>

      {isRejected && doc?.rejection_reason && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-2.5 py-1.5">
          {doc.rejection_reason}
        </p>
      )}

      {isApproved ? (
        <div className="flex items-center gap-1.5 text-xs text-green-600 font-medium">
          <CheckCircle size={14} /> {t('driver.verification.docApproved')}
        </div>
      ) : (
        <>
          <input
            ref={fileRef} type="file" accept="image/*,.pdf" className="hidden"
            onChange={handleSelect} disabled={locked || isUploading}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={locked || isUploading}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {isUploading ? <Loader2 size={14} className="animate-spin" />
              : doc ? <RefreshCw size={14} /> : <Upload size={14} />}
            {doc ? t('driver.verification.replace') : t('driver.verification.upload')}
          </button>
        </>
      )}
    </motion.div>
  )
}

export default function DriverVerification() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [uploadingType, setUploadingType] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['driver-profile'],
    queryFn: driverAPI.getProfile,
  })
  const driver = data?.data?.data
  const documents = driver?.documents || []
  const status = driver?.verification_status
  const docByType = Object.fromEntries(documents.map((d) => [d.document_type, d]))
  const uploadedCount = DOCUMENT_TYPES.filter((dt) => docByType[dt]).length
  const allUploaded = uploadedCount === DOCUMENT_TYPES.length
  const locked = status === 'under_review' || status === 'approved'

  const uploadMutation = useMutation({
    mutationFn: ({ docType, file }) => {
      const formData = new FormData()
      formData.append('document_type', docType)
      formData.append('document_file', file)
      return driverAPI.uploadDocument(formData)
    },
    onMutate: ({ docType }) => setUploadingType(docType),
    onSuccess: () => {
      toast.success(t('driver.verification.uploaded'))
      queryClient.invalidateQueries(['driver-profile'])
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('driver.verification.uploadFailed')),
    onSettled: () => setUploadingType(null),
  })

  const submitMutation = useMutation({
    mutationFn: () => driverAPI.submitVerification(),
    onSuccess: () => {
      toast.success(t('driver.verification.submitted'))
      queryClient.invalidateQueries(['driver-profile'])
      queryClient.invalidateQueries(['driver-dashboard'])
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('driver.verification.submitFailed')),
  })

  if (isLoading) {
    return <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 skeleton rounded-2xl" />)}</div>
  }

  const banner = {
    approved: { icon: ShieldCheck, cls: 'bg-green-50 border-green-200 text-green-800', titleKey: 'driver.verification.bannerApprovedTitle', descKey: 'driver.verification.bannerApprovedDesc' },
    under_review: { icon: Clock, cls: 'bg-blue-50 border-blue-200 text-blue-800', titleKey: 'driver.verification.bannerReviewTitle', descKey: 'driver.verification.bannerReviewDesc' },
    rejected: { icon: ShieldAlert, cls: 'bg-red-50 border-red-200 text-red-800', titleKey: 'driver.verification.bannerRejectedTitle', descKey: 'driver.verification.bannerRejectedDesc' },
    pending: { icon: ShieldAlert, cls: 'bg-yellow-50 border-yellow-200 text-yellow-800', titleKey: 'driver.verification.bannerPendingTitle', descKey: 'driver.verification.bannerPendingDesc' },
  }[status] || {}
  const BannerIcon = banner.icon

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-gray-900">{t('driver.verification.title')}</h1>
        <p className="text-gray-500 text-sm mt-1">{t('driver.verification.subtitle')}</p>
      </div>

      {/* Status banner */}
      {BannerIcon && (
        <div className={`p-4 rounded-xl border flex items-start gap-3 ${banner.cls}`}>
          <BannerIcon size={18} className="flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold">{t(banner.titleKey)}</p>
            <p className="text-xs mt-0.5 opacity-90">
              {status === 'rejected' && driver?.rejection_reason
                ? driver.rejection_reason
                : t(banner.descKey)}
            </p>
          </div>
        </div>
      )}

      {/* Progress */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
          <div className="h-full bg-orange-500 transition-all" style={{ width: `${(uploadedCount / DOCUMENT_TYPES.length) * 100}%` }} />
        </div>
        <span className="text-xs font-medium text-gray-500">
          {t('driver.verification.progress', { done: uploadedCount, total: DOCUMENT_TYPES.length })}
        </span>
      </div>

      {/* Document grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {DOCUMENT_TYPES.map((docType) => (
          <DocumentCard
            key={docType}
            docType={docType}
            doc={docByType[docType]}
            locked={locked}
            isUploading={uploadingType === docType}
            onUpload={(type, file) => uploadMutation.mutate({ docType: type, file })}
          />
        ))}
      </div>

      {/* Submit */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-900">{t('driver.verification.submitTitle')}</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {locked ? t('driver.verification.submitLocked') : t('driver.verification.submitHint')}
          </p>
        </div>
        <button
          onClick={() => submitMutation.mutate()}
          disabled={!allUploaded || locked || submitMutation.isPending}
          className="btn-primary flex items-center justify-center gap-2 px-6 py-3 text-sm disabled:opacity-50"
        >
          {submitMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
          {t('driver.verification.submitButton')}
        </button>
      </div>
    </div>
  )
}
