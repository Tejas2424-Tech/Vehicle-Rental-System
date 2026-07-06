import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Search, CheckCircle, XCircle, Loader2, Eye, IdCard, FileText, ExternalLink,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { driverAPI } from '@/services/api'
import toast from 'react-hot-toast'

const STATUS_COLORS = {
  approved: 'bg-green-50 text-green-700 border-green-200',
  under_review: 'bg-blue-50 text-blue-700 border-blue-200',
  pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  suspended: 'bg-gray-50 text-gray-700 border-gray-200',
}

const DOC_STATUS_COLORS = {
  approved: 'bg-green-50 text-green-700 border-green-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
}

function DriverReviewModal({ driver, onClose, onReviewDocs, onApproveAll, onRejectAll, onSuspend, onReactivate, isProcessing }) {
  const { t } = useTranslation()
  // local per-document decisions: { [document_type]: { status, reason } }
  const [decisions, setDecisions] = useState({})
  const [rejectAll, setRejectAll] = useState(false)
  const [rejectAllNote, setRejectAllNote] = useState('')

  const documents = driver.documents || []

  const setDecision = (docType, status, reason = '') =>
    setDecisions((d) => ({ ...d, [docType]: { status, reason: reason ?? d[docType]?.reason ?? '' } }))

  const submitDecisions = () => {
    const payload = Object.entries(decisions).map(([document_type, v]) => ({
      document_type, status: v.status, reason: v.reason,
    }))
    if (!payload.length) {
      toast.error(t('admin.drivers.noDecisions'))
      return
    }
    onReviewDocs(driver.id, payload)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white">
          <div>
            <h3 className="font-heading font-semibold text-gray-900">
              {driver.user_detail?.full_name || driver.user_detail?.email}
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">{t('admin.drivers.license')}: {driver.license_number}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <XCircle size={18} />
          </button>
        </div>

        <div className="p-6 space-y-3">
          {driver.missing_documents?.length > 0 && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {t('admin.drivers.missingDocs', { count: driver.missing_documents.length })}
            </p>
          )}

          {documents.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">{t('admin.drivers.noDocsUploaded')}</p>
          ) : documents.map((doc) => {
            const decision = decisions[doc.document_type]
            const effectiveStatus = decision?.status || doc.status
            return (
              <div key={doc.id} className="border border-gray-100 rounded-xl p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText size={15} className="text-orange-600 flex-shrink-0" />
                    <span className="text-sm font-medium text-gray-900">{t(`driverDocType.${doc.document_type}`)}</span>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${DOC_STATUS_COLORS[effectiveStatus] || ''}`}>
                    {t(`driver.verification.docStatus.${effectiveStatus}`, { defaultValue: effectiveStatus })}
                  </span>
                </div>
                <a href={doc.document_file} target="_blank" rel="noreferrer"
                  className="text-xs text-orange-600 hover:text-orange-700 inline-flex items-center gap-1 mb-2">
                  <ExternalLink size={12} /> {t('admin.drivers.openDocument')}
                </a>
                <div className="flex items-center gap-2">
                  <button onClick={() => setDecision(doc.document_type, 'approved')}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium border ${
                      decision?.status === 'approved' ? 'bg-green-600 text-white border-green-600' : 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'}`}>
                    <CheckCircle size={13} /> {t('admin.drivers.approve')}
                  </button>
                  <button onClick={() => setDecision(doc.document_type, 'rejected')}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium border ${
                      decision?.status === 'rejected' ? 'bg-red-600 text-white border-red-600' : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'}`}>
                    <XCircle size={13} /> {t('admin.drivers.reject')}
                  </button>
                </div>
                {decision?.status === 'rejected' && (
                  <input
                    value={decision.reason} onChange={(e) => setDecision(doc.document_type, 'rejected', e.target.value)}
                    placeholder={t('admin.drivers.rejectionPlaceholder')}
                    className="mt-2 w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none" />
                )}
                {doc.status === 'rejected' && doc.rejection_reason && !decision && (
                  <p className="mt-2 text-xs text-red-600">{doc.rejection_reason}</p>
                )}
              </div>
            )
          })}
        </div>

        <div className="p-6 border-t border-gray-100 space-y-3 sticky bottom-0 bg-white">
          <button onClick={submitDecisions} disabled={isProcessing}
            className="w-full btn-primary flex items-center justify-center gap-2 py-3 text-sm disabled:opacity-50">
            {isProcessing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
            {t('admin.drivers.saveDecisions')}
          </button>
          <div className="flex gap-3">
            <button onClick={() => onApproveAll(driver.id)} disabled={isProcessing || driver.missing_documents?.length > 0}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-green-50 text-green-700 border border-green-200 text-sm font-medium hover:bg-green-100 disabled:opacity-50">
              <CheckCircle size={14} /> {t('admin.drivers.approveAll')}
            </button>
            {!rejectAll ? (
              <button onClick={() => setRejectAll(true)}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-sm font-medium hover:bg-red-100">
                <XCircle size={14} /> {t('admin.drivers.rejectAll')}
              </button>
            ) : null}
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <button onClick={() => onSuspend(driver.id)} disabled={isProcessing || driver.verification_status === 'suspended'}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gray-50 text-gray-700 border border-gray-200 text-sm font-medium hover:bg-gray-100 disabled:opacity-50">
              <XCircle size={14} /> {t('admin.drivers.suspend', { defaultValue: 'Suspend' })}
            </button>
            <button onClick={() => onReactivate(driver.id)} disabled={isProcessing || driver.verification_status !== 'suspended'}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 text-sm font-medium hover:bg-amber-100 disabled:opacity-50">
              <CheckCircle size={14} /> {t('admin.drivers.reactivate', { defaultValue: 'Reactivate' })}
            </button>
          </div>
          {rejectAll && (
            <div className="space-y-2">
              <textarea value={rejectAllNote} onChange={(e) => setRejectAllNote(e.target.value)}
                placeholder={t('admin.drivers.rejectionPlaceholder')} rows={2}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none resize-none" />
              <div className="flex gap-2">
                <button onClick={() => onRejectAll(driver.id, rejectAllNote)} disabled={isProcessing}
                  className="flex-1 py-2.5 bg-red-600 text-white text-sm rounded-lg font-medium hover:bg-red-700 disabled:opacity-50">
                  {t('admin.drivers.confirmReject')}
                </button>
                <button onClick={() => setRejectAll(false)}
                  className="px-4 py-2.5 border border-gray-200 text-sm rounded-lg text-gray-600">
                  {t('admin.drivers.cancel')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function AdminDrivers() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['admin-drivers', search, status, page],
    queryFn: () => driverAPI.adminList({ search, verification_status: status || undefined, page }),
  })
  const drivers = data?.data?.data?.results || []
  const count = data?.data?.data?.count || 0
  const totalPages = Math.ceil(count / 20)

  const reviewMutation = useMutation({
    mutationFn: ({ id, data }) => driverAPI.adminApprove(id, data),
    onSuccess: (res) => {
      toast.success(res?.data?.message || t('admin.drivers.actionDone'))
      queryClient.invalidateQueries(['admin-drivers'])
      setSelected(null)
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('admin.drivers.actionFailed')),
  })

  const suspendMutation = useMutation({
    mutationFn: (id) => driverAPI.adminSuspend(id),
    onSuccess: (res) => {
      toast.success(res?.data?.message || t('admin.drivers.actionDone'))
      queryClient.invalidateQueries(['admin-drivers'])
      setSelected(null)
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('admin.drivers.actionFailed')),
  })

  const reactivateMutation = useMutation({
    mutationFn: (id) => driverAPI.adminReactivate(id),
    onSuccess: (res) => {
      toast.success(res?.data?.message || t('admin.drivers.actionDone'))
      queryClient.invalidateQueries(['admin-drivers'])
      setSelected(null)
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('admin.drivers.actionFailed')),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-gray-900">{t('admin.drivers.title')}</h1>
        <p className="text-gray-500 text-sm mt-1">{t('admin.drivers.totalDrivers', { count })}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="search" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder={t('admin.drivers.searchPlaceholder')}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}
          className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white">
          <option value="">{t('admin.drivers.allStatus')}</option>
          <option value="pending">{t('driver.verification.docStatus.pending')}</option>
          <option value="under_review">{t('admin.drivers.statusUnderReview')}</option>
          <option value="approved">{t('admin.drivers.statusApproved')}</option>
          <option value="rejected">{t('admin.drivers.statusRejected')}</option>
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 skeleton rounded-xl" />)}</div>
      ) : drivers.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
          <IdCard size={32} className="text-gray-300 mx-auto mb-2" />
          <p className="text-gray-400 text-sm">{t('admin.drivers.noDrivers')}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="divide-y divide-gray-50">
            {drivers.map((driver) => {
              const docCount = driver.documents?.length || 0
              return (
                <motion.div key={driver.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 hover:bg-gray-50/50 transition-colors">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-orange-50 flex items-center justify-center flex-shrink-0">
                      <IdCard size={20} className="text-orange-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 text-sm truncate">
                        {driver.user_detail?.full_name || driver.user_detail?.email}
                      </p>
                      <p className="text-xs text-gray-400 truncate">
                        {driver.license_number} · {t('admin.drivers.docsCount', { count: docCount })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${STATUS_COLORS[driver.verification_status] || 'bg-gray-50 text-gray-700 border-gray-200'}`}>
                      {t(`admin.drivers.status${driver.verification_status === 'under_review' ? 'UnderReview' : driver.verification_status?.charAt(0).toUpperCase() + driver.verification_status?.slice(1)}`, { defaultValue: driver.verification_status?.replace('_', ' ') })}
                    </span>
                    <button onClick={() => setSelected(driver)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                      <Eye size={15} />
                    </button>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button onClick={() => setPage((p) => p - 1)} disabled={page === 1}
            className="px-4 py-2 text-sm rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50">
            {t('pagination.previous')}
          </button>
          <span className="text-sm text-gray-500">{t('pagination.pageOf', { page, total: totalPages })}</span>
          <button onClick={() => setPage((p) => p + 1)} disabled={page === totalPages}
            className="px-4 py-2 text-sm rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50">
            {t('pagination.next')}
          </button>
        </div>
      )}

      {selected && (
        <DriverReviewModal
          driver={selected}
          onClose={() => setSelected(null)}
          onReviewDocs={(id, documents) => reviewMutation.mutate({ id, data: { action: 'review', documents } })}
          onApproveAll={(id) => reviewMutation.mutate({ id, data: { action: 'approve' } })}
          onRejectAll={(id, reason) => reviewMutation.mutate({ id, data: { action: 'reject', reason } })}
          onSuspend={(id) => suspendMutation.mutate(id)}
          onReactivate={(id) => reactivateMutation.mutate(id)}
          isProcessing={reviewMutation.isPending || suspendMutation.isPending || reactivateMutation.isPending}
        />
      )}
    </div>
  )
}
