import { Link } from 'react-router-dom'
import { Truck, Mail, Phone, MapPin, Facebook, Twitter, Instagram, Linkedin } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="bg-slate-900 text-slate-300">
      <div className="container-xl py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          {/* Brand */}
          <div>
            <Link to="/" className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                <Truck className="text-white" size={18} />
              </div>
              <span className="font-heading font-bold text-xl text-white">Fleetora</span>
            </Link>
            <p className="text-sm leading-relaxed text-slate-400 mb-6">
              {t('footer.tagline')}
            </p>
            <div className="flex gap-4">
              {[Facebook, Twitter, Instagram, Linkedin].map((Icon, i) => (
                <a key={i} href="#" className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-orange-500 flex items-center justify-center transition-colors">
                  <Icon size={15} />
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white font-semibold mb-4">{t('footer.quickLinks')}</h4>
            <ul className="space-y-2.5 text-sm">
              {['findVehicles', 'listFleet', 'howItWorks', 'pricing', 'blog'].map((key) => (
                <li key={key}>
                  <Link to="#" className="hover:text-orange-400 transition-colors">{t(`footer.${key}`)}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Vehicle Types */}
          <div>
            <h4 className="text-white font-semibold mb-4">{t('footer.vehicleTypes')}</h4>
            <ul className="space-y-2.5 text-sm">
              {['pickup_truck', 'mini_truck', 'container_truck', 'trailer', 'bus', 'crane', 'tipper'].map((cat) => (
                <li key={cat}>
                  <Link to={`/vehicles?category=${cat}`} className="hover:text-orange-400 transition-colors">
                    {t(`vehicleCategory.${cat}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white font-semibold mb-4">{t('footer.contactUs')}</h4>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-3">
                <MapPin size={16} className="text-orange-400 flex-shrink-0 mt-0.5" />
                <span className="text-slate-400">{t('footer.address')}</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone size={16} className="text-orange-400 flex-shrink-0" />
                <a href="tel:+918000000000" className="hover:text-orange-400 transition-colors">+91 80000 00000</a>
              </li>
              <li className="flex items-center gap-3">
                <Mail size={16} className="text-orange-400 flex-shrink-0" />
                <a href="mailto:support@fleetora.in" className="hover:text-orange-400 transition-colors">support@fleetora.in</a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800">
        <div className="container-xl py-6 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <span>{t('footer.rights', { year: new Date().getFullYear() })}</span>
          <div className="flex gap-6">
            <Link to="/privacy" className="hover:text-orange-400 transition-colors">{t('footer.privacy')}</Link>
            <Link to="/terms" className="hover:text-orange-400 transition-colors">{t('footer.terms')}</Link>
            <Link to="/refund-policy" className="hover:text-orange-400 transition-colors">{t('footer.refund')}</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
