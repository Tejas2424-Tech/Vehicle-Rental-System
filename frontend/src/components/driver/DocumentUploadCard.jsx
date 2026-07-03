import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload, FileText, CheckCircle2, RefreshCw, Trash2, Loader2, AlertTriangle, Camera,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { ACCEPTED_TYPES, MAX_FILE_BYTES, slotStatus, STATUS_LABEL_KEY, STATUS_BADGE } from './verificationConfig'

const isPdf = (url = '') => /\.pdf($|\?)/i.test(url)

function validateFile(file, t) {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    toast.error(t('driver.verification.invalidFile'))
    return false
  }
  if (file.size > MAX_FILE_BYTES) {
    toast.error(t('driver.verification.fileTooLarge'))
    return false
  }
  return true
}

function Slot({ documentType, doc, verificationStatus, onUpload, onDelete, uploading, locked, slotLabel, allowCamera }) {
  const { t } = useTranslation()
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const status = slotStatus(doc, verificationStatus)
  const filled = status !== 'missing'

  const handleFiles = (files) => {
    const file = files?.[0]
    if (!file) return
    if (!validateFile(file, t)) return
    onUpload(documentType, file)
  }
  const onDrop = (e) => {
    e.preventDefault(); setDragging(false)
    if (locked) return
    handleFiles(e.dataTransfer.files)
  }
  const pick = (camera) => {
    if (locked) return
    inputRef.current.accept = camera ? 'image/*' : ACCEPTED_TYPES.join(',')
    if (camera) inputRef.current.setAttribute('capture', 'environment')
    else inputRef.current.removeAttribute('capture')
    inputRef.current.click()
  }

  return (
    <div>
      {slotLabel && <p className="text-xs font-medium text-gray-500 mb-1.5">{slotLabel}</p>}
      <input ref={inputRef} type="file" className="hidden"
        onChange={(e) => { const f = e.target.files; e.target.value = ''; handleFiles(f) }} />

      {!filled ? (
        <button
          type="button" onClick={() => pick(false)} disabled={locked || uploading}
          onDragOver={(e) => { e.preventDefault(); if (!locked) setDragging(true) }}
          onDragLeave={() => setDragging(false)} onDrop={onDrop}
          className={`w-full h-32 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1.5 text-center px-2 transition-colors disabled:opacity-50
            ${dragging ? 'border-orange-400 bg-orange-50' : 'border-gray-200 hover:border-orange-300 hover:bg-gray-50'}`}
        >
          {uploading ? (
            <><Loader2 size={20} className="text-orange-500 animate-spin" /><span className="text-xs text-gray-500">{t('driver.verification.wizard.uploading')}</span></>
          ) : (
            <><Upload size={20} className="text-gray-400" /><span className="text-xs text-gray-500">{t('driver.verification.wizard.dropHere')}</span></>
          )}
        </button>
      ) : (
        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}
          className="rounded-xl border border-gray-200 overflow-hidden">
          <div className="h-32 bg-gray-50 flex items-center justify-center relative">
            {isPdf(doc.document_file) ? (
              <a href={doc.document_file} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-1 text-orange-600">
                <FileText size={26} /><span className="text-xs">{t('driver.verification.wizard.pdfFile')}</span>
              </a>
            ) : (
              <img src={doc.document_file} alt={documentType} className="w-full h-full object-cover" />
            )}
            <AnimatePresence>
              {uploading && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-white/70 flex items-center justify-center">
                  <Loader2 size={22} className="text-orange-500 animate-spin" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center justify-between gap-2 px-2.5 py-2 bg-white">
            <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${STATUS_BADGE[status]}`}>
              {t(`driver.verification.wizard.${STATUS_LABEL_KEY[status]}`)}
            </span>
            {!locked && status !== 'approved' && (
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => pick(false)} disabled={uploading}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600" title={t('driver.verification.wizard.replace')}>
                  <RefreshCw size={14} />
                </button>
                <button type="button" onClick={() => onDelete(doc)} disabled={uploading}
                  className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500" title={t('driver.verification.wizard.delete')}>
                  <Trash2 size={14} />
                </button>
              </div>
            )}
            {status === 'approved' && <CheckCircle2 size={16} className="text-green-500" />}
          </div>

          {status === 'rejected' && doc.rejection_reason && (
            <div className="px-2.5 py-2 bg-red-50 border-t border-red-100">
              <p className="text-[11px] text-red-600 flex items-start gap-1">
                <AlertTriangle size={12} className="flex-shrink-0 mt-0.5" />
                <span><span className="font-medium">{t('driver.verification.wizard.reason')}:</span> {doc.rejection_reason}</span>
              </p>
              <button type="button" onClick={() => pick(false)} disabled={uploading}
                className="mt-1.5 w-full text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg py-1.5 hover:bg-red-50">
                {t('driver.verification.wizard.uploadAgain')}
              </button>
            </div>
          )}
        </motion.div>
      )}

      {allowCamera && !filled && !locked && (
        <button type="button" onClick={() => pick(true)}
          className="mt-2 w-full flex items-center justify-center gap-1.5 text-xs text-gray-500 hover:text-orange-600 py-1">
          <Camera size={13} /> {t('driver.verification.wizard.takePhoto')}
        </button>
      )}
    </div>
  )
}

/**
 * A document card holding 1–2 slots (e.g. Aadhaar front+back). Presentational —
 * upload/delete are driven by the wizard via onUpload/onDelete.
 */
export default function DocumentUploadCard({ card, docByType, verificationStatus, onUpload, onDelete, uploadingType, locked }) {
  const { t } = useTranslation()
  const two = card.slots.length === 2
  const title = t(`driverDocType.${card.slots[0]}`).replace(/\s*\((Front|Back|सामने|पीछे|समोर|मागे)\)\s*$/i, '')

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 bg-orange-50 rounded-lg flex items-center justify-center flex-shrink-0">
          <FileText size={15} className="text-orange-600" />
        </div>
        <p className="text-sm font-semibold text-gray-900">{two ? title : t(`driverDocType.${card.slots[0]}`)}</p>
      </div>
      <div className={two ? 'grid grid-cols-2 gap-3' : ''}>
        {card.slots.map((type, i) => (
          <Slot
            key={type}
            documentType={type}
            doc={docByType[type]}
            verificationStatus={verificationStatus}
            onUpload={onUpload}
            onDelete={onDelete}
            uploading={uploadingType === type}
            locked={locked}
            slotLabel={two ? t(`driver.verification.wizard.${i === 0 ? 'front' : 'back'}`) : null}
          />
        ))}
      </div>
    </div>
  )
}
