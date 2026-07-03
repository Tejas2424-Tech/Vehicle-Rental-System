import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Camera, Upload, RefreshCw, Trash2, Loader2, CheckCircle2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { ACCEPTED_TYPES, MAX_FILE_BYTES, slotStatus, STATUS_LABEL_KEY, STATUS_BADGE } from './verificationConfig'

/**
 * Selfie step — live camera capture with a graceful upload fallback.
 */
export default function SelfieCapture({ doc, verificationStatus, onUpload, onDelete, uploading, locked }) {
  const { t } = useTranslation()
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const fileRef = useRef(null)
  const [cameraOn, setCameraOn] = useState(false)
  const status = slotStatus(doc, verificationStatus)
  const filled = status !== 'missing'

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tk) => tk.stop())
    streamRef.current = null
    setCameraOn(false)
  }
  useEffect(() => () => stopCamera(), [])

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } })
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
      setCameraOn(true)
    } catch {
      toast.error(t('driver.verification.wizard.cameraDenied'))
      fileRef.current?.click()
    }
  }

  const capture = () => {
    const video = videoRef.current
    if (!video) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    canvas.toBlob((blob) => {
      if (!blob) return
      const file = new File([blob], `selfie_${Date.now()}.jpg`, { type: 'image/jpeg' })
      stopCamera()
      onUpload('selfie', file)
    }, 'image/jpeg', 0.9)
  }

  const handleFile = (files) => {
    const file = files?.[0]
    if (!file) return
    if (!ACCEPTED_TYPES.includes(file.type)) return toast.error(t('driver.verification.invalidFile'))
    if (file.size > MAX_FILE_BYTES) return toast.error(t('driver.verification.fileTooLarge'))
    onUpload('selfie', file)
  }

  return (
    <div className="max-w-sm mx-auto">
      <input ref={fileRef} type="file" accept="image/*" capture="user" className="hidden"
        onChange={(e) => { const f = e.target.files; e.target.value = ''; handleFile(f) }} />

      <div className="rounded-2xl border border-gray-200 overflow-hidden bg-gray-900 aspect-square flex items-center justify-center relative">
        {cameraOn ? (
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover -scale-x-100" />
        ) : filled ? (
          <img src={doc.document_file} alt="selfie" className="w-full h-full object-cover" />
        ) : (
          <div className="text-gray-500 flex flex-col items-center gap-2">
            <Camera size={40} />
            <span className="text-xs">{t('driverDocType.selfie')}</span>
          </div>
        )}
        {uploading && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <Loader2 size={28} className="text-white animate-spin" />
          </div>
        )}
      </div>

      {filled && (
        <div className="flex items-center justify-between mt-3">
          <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${STATUS_BADGE[status]}`}>
            {t(`driver.verification.wizard.${STATUS_LABEL_KEY[status]}`)}
          </span>
          {status === 'approved' && <CheckCircle2 size={16} className="text-green-500" />}
        </div>
      )}

      {!locked && status !== 'approved' && (
        <div className="mt-3 space-y-2">
          {cameraOn ? (
            <div className="flex gap-2">
              <button type="button" onClick={capture}
                className="flex-1 btn-primary py-2.5 text-sm flex items-center justify-center gap-2">
                <Camera size={15} /> {t('driver.verification.wizard.capture')}
              </button>
              <button type="button" onClick={stopCamera}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50">
                <X size={15} />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button type="button" onClick={startCamera} disabled={uploading}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-orange-50 text-orange-700 border border-orange-200 text-sm font-medium hover:bg-orange-100 disabled:opacity-50">
                {filled ? <RefreshCw size={15} /> : <Camera size={15} />}
                {filled ? t('driver.verification.wizard.retake') : t('driver.verification.wizard.useCamera')}
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50">
                <Upload size={15} /> {t('driver.verification.wizard.uploadInstead')}
              </button>
            </div>
          )}
          {filled && !cameraOn && (
            <button type="button" onClick={() => onDelete(doc)} disabled={uploading}
              className="w-full flex items-center justify-center gap-1.5 text-xs text-gray-400 hover:text-red-500 py-1">
              <Trash2 size={13} /> {t('driver.verification.wizard.delete')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
