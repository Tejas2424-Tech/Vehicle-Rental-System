// Shared config + helpers for the driver verification wizard.
// All 8 document types are the REAL DriverDocument types (REQUIRED_DRIVER_DOCUMENTS).

// The 8 required document types, in wizard order.
export const ALL_DOC_TYPES = [
  'aadhaar_front', 'aadhaar_back', 'pan',
  'license_front', 'license_back',
  'police_verification', 'medical_fitness',
  'selfie',
]

// Upload cards grouped by step. A card may hold 1–2 slots (each slot = one document_type).
export const IDENTITY_CARDS = [
  { key: 'aadhaar', slots: ['aadhaar_front', 'aadhaar_back'] },
  { key: 'pan', slots: ['pan'] },
  { key: 'license', slots: ['license_front', 'license_back'] },
]
export const CLEARANCE_CARDS = [
  { key: 'police_verification', slots: ['police_verification'] },
  { key: 'medical_fitness', slots: ['medical_fitness'] },
]

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'application/pdf']
export const MAX_FILE_BYTES = 5 * 1024 * 1024

/**
 * Derive the wizard-level status of a single document slot from the real
 * DriverDocument.status plus the driver's overall verification_status.
 * Returns one of: missing | uploaded | under_review | approved | rejected
 */
export function slotStatus(doc, verificationStatus) {
  if (!doc) return 'missing'
  if (doc.status === 'approved') return 'approved'
  if (doc.status === 'rejected') return 'rejected'
  // pending
  return verificationStatus === 'under_review' ? 'under_review' : 'uploaded'
}

// Map a slot status to the i18n label key under driver.verification.wizard.
export const STATUS_LABEL_KEY = {
  missing: 'statusMissing',
  uploaded: 'statusUploaded',
  under_review: 'statusUnderReview',
  approved: 'statusApproved',
  rejected: 'statusNeedsReupload',
}

// Tailwind classes per slot status (badge).
export const STATUS_BADGE = {
  missing: 'bg-gray-100 text-gray-500 border-gray-200',
  uploaded: 'bg-blue-50 text-blue-700 border-blue-200',
  under_review: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-green-50 text-green-700 border-green-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
}

// Build a { document_type: doc } lookup from the driver's documents array.
export function indexDocs(documents = []) {
  return Object.fromEntries(documents.map((d) => [d.document_type, d]))
}

// True when every required document exists (any status).
export function allUploaded(docByType) {
  return ALL_DOC_TYPES.every((t) => docByType[t])
}
