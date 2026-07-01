import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Globe, Check, ChevronDown } from 'lucide-react'
import { SUPPORTED_LANGUAGES } from '@/i18n'

/**
 * Language selector dropdown. Changing the language updates i18next, which
 * persists the choice to localStorage (key: fleetora_lang) via the detector.
 *
 * @param {boolean} light - render light text for dark/transparent backgrounds.
 */
export default function LanguageSelector({ light = false }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const current = SUPPORTED_LANGUAGES.find((l) => i18n.language?.startsWith(l.code)) || SUPPORTED_LANGUAGES[0]

  const changeLanguage = (code) => {
    i18n.changeLanguage(code)
    setOpen(false)
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t('language.label')}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
          light ? 'text-white/90 hover:bg-white/10' : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        <Globe size={16} />
        <span className="hidden sm:inline">{t(current.labelKey)}</span>
        <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-40 bg-white rounded-xl border border-gray-100 shadow-lg py-1 z-50">
          {SUPPORTED_LANGUAGES.map((lng) => (
            <button
              key={lng.code}
              type="button"
              onClick={() => changeLanguage(lng.code)}
              className="w-full flex items-center justify-between px-3 py-2 text-sm text-gray-700 hover:bg-orange-50 hover:text-orange-600"
            >
              {t(lng.labelKey)}
              {current.code === lng.code && <Check size={14} className="text-orange-500" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
