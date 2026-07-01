import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Truck, Menu, X, ChevronDown, LogIn, UserPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/AuthContext'
import LanguageSelector from '@/components/common/LanguageSelector'

const navLinks = [
  { labelKey: 'nav.findVehicles', href: '/vehicles' },
  { labelKey: 'nav.listYourFleet', href: '/register/fleet-owner' },
  { labelKey: 'nav.howItWorks', href: '/#how-it-works' },
]

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { isAuthenticated, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation()

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const dashboardPath = {
    customer: '/dashboard',
    fleet_owner: '/fleet-owner/dashboard',
    driver: '/driver/dashboard',
    admin: '/admin/dashboard',
    super_admin: '/admin/dashboard',
  }[user?.role] || '/dashboard'

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
      scrolled ? 'bg-white/95 backdrop-blur-md shadow-sm border-b border-gray-100' : 'bg-transparent'
    }`}>
      <div className="container-xl flex items-center justify-between h-16">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
            <Truck className="w-4.5 h-4.5 text-white" size={18} />
          </div>
          <span className={`font-heading font-bold text-xl ${scrolled ? 'text-gray-900' : 'text-white'}`}>
            Fleetora
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              to={link.href}
              className={`text-sm font-medium transition-colors hover:text-orange-500 ${
                scrolled ? 'text-gray-600' : 'text-white/90'
              }`}
            >
              {t(link.labelKey)}
            </Link>
          ))}
        </nav>

        {/* Auth buttons */}
        <div className="hidden md:flex items-center gap-3">
          <LanguageSelector light={!scrolled} />
          {isAuthenticated ? (
            <Link
              to={dashboardPath}
              className="btn-primary text-sm py-2 px-4"
            >
              {t('common.dashboard')}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={`text-sm font-medium transition-colors hover:text-orange-500 ${
                  scrolled ? 'text-gray-600' : 'text-white/90'
                }`}
              >
                {t('common.signIn')}
              </Link>
              <Link to="/register" className="btn-primary text-sm py-2 px-4">
                {t('common.getStarted')}
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className={`md:hidden p-2 rounded-lg transition-colors ${
            scrolled ? 'text-gray-700 hover:bg-gray-100' : 'text-white hover:bg-white/10'
          }`}
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="md:hidden bg-white border-b border-gray-100 shadow-lg"
          >
            <div className="container-xl py-4 space-y-2">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  className="block px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-orange-50 hover:text-orange-600 rounded-lg"
                  onClick={() => setMobileOpen(false)}
                >
                  {t(link.labelKey)}
                </Link>
              ))}
              <div className="px-2 py-1">
                <LanguageSelector />
              </div>
              <div className="pt-2 border-t border-gray-100 flex gap-2">
                {isAuthenticated ? (
                  <Link to={dashboardPath} className="flex-1 btn-primary text-sm text-center py-2.5">
                    {t('common.dashboard')}
                  </Link>
                ) : (
                  <>
                    <Link to="/login" className="flex-1 btn-outline text-sm text-center py-2.5">{t('common.signIn')}</Link>
                    <Link to="/register" className="flex-1 btn-primary text-sm text-center py-2.5">{t('common.getStarted')}</Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
