import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const STEP_KEYS = ['personal', 'identity', 'clearances', 'selfie', 'review']

export default function VerificationStepper({ step, maxStepReached, onStepClick }) {
  const { t } = useTranslation()
  return (
    <div>
      {/* Mobile: compact */}
      <div className="sm:hidden mb-1">
        <p className="text-sm font-medium text-gray-900">
          {t('driver.verification.wizard.stepOf', { current: step + 1, total: STEP_KEYS.length })}
          <span className="text-gray-400"> · {t(`driver.verification.wizard.steps.${STEP_KEYS[step]}`)}</span>
        </p>
        <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div className="h-full bg-orange-500 transition-all" style={{ width: `${((step + 1) / STEP_KEYS.length) * 100}%` }} />
        </div>
      </div>

      {/* Desktop: full stepper */}
      <div className="hidden sm:flex items-center">
        {STEP_KEYS.map((key, i) => {
          const done = i < step
          const active = i === step
          const reachable = i <= maxStepReached
          return (
            <div key={key} className="flex items-center flex-1 last:flex-none">
              <button
                type="button"
                onClick={() => reachable && onStepClick(i)}
                disabled={!reachable}
                className={`flex items-center gap-2 ${reachable ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold border-2 transition-colors flex-shrink-0
                  ${done ? 'bg-orange-500 border-orange-500 text-white'
                    : active ? 'border-orange-500 text-orange-600 bg-orange-50'
                    : 'border-gray-200 text-gray-400 bg-white'}`}>
                  {done ? <Check size={15} /> : i + 1}
                </span>
                <span className={`text-sm font-medium whitespace-nowrap ${active ? 'text-gray-900' : 'text-gray-400'}`}>
                  {t(`driver.verification.wizard.steps.${key}`)}
                </span>
              </button>
              {i < STEP_KEYS.length - 1 && (
                <div className={`h-0.5 flex-1 mx-3 rounded ${i < step ? 'bg-orange-400' : 'bg-gray-100'}`} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
