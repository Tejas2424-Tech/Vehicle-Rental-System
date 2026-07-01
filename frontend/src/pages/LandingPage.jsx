import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useInView } from 'framer-motion'
import {
  Truck, Shield, MapPin, Zap, CreditCard, BarChart3, Bot,
  TrendingUp, Wrench, MessageSquare, Star, ChevronDown,
  ArrowRight, CheckCircle, Users, Award, Clock
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { VEHICLE_CATEGORIES, PLATFORM_STATS } from '@/constants'

/* ─── Animation helpers ─────────────────────────────── */
function FadeIn({ children, delay = 0, direction = 'up', className = '' }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  const variants = {
    hidden: { opacity: 0, y: direction === 'up' ? 30 : -30, x: direction === 'left' ? -30 : direction === 'right' ? 30 : 0 },
    visible: { opacity: 1, y: 0, x: 0, transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] } },
  }
  return (
    <motion.div ref={ref} initial="hidden" animate={inView ? 'visible' : 'hidden'} variants={variants} className={className}>
      {children}
    </motion.div>
  )
}

/* ─── Hero Section ──────────────────────────────────── */
function HeroSection() {
  const { t } = useTranslation()
  return (
    <section className="relative min-h-screen -mt-16 flex items-center overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0" style={{
          backgroundImage: 'radial-gradient(circle at 25px 25px, rgba(249,115,22,0.3) 2px, transparent 0)',
          backgroundSize: '50px 50px'
        }} />
      </div>

      {/* Glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-orange-500/20 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl" />

      <div className="container-xl relative z-10 py-24">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-orange-500/20 border border-orange-500/30 text-orange-300 text-sm font-medium mb-6"
            >
              <Zap size={14} />
              {t('landing.hero.badge')}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl md:text-5xl lg:text-6xl font-heading font-bold text-white leading-tight"
            >
              {t('landing.hero.titlePrefix')}{' '}
              <span className="text-gradient bg-gradient-to-r from-orange-400 to-orange-600 bg-clip-text text-transparent">
                {t('landing.hero.titleHighlight')}
              </span>{' '}
              {t('landing.hero.titleSuffix')}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="mt-6 text-lg text-slate-300 leading-relaxed max-w-xl"
            >
              {t('landing.hero.subtitle')}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mt-8 flex flex-wrap gap-4"
            >
              <Link to="/vehicles" className="btn-primary text-base px-8 py-3.5 flex items-center gap-2">
                {t('landing.hero.findVehicles')}
                <ArrowRight size={18} />
              </Link>
              <Link to="/register/fleet-owner" className="flex items-center gap-2 px-8 py-3.5 rounded-lg border-2 border-white/30 text-white hover:bg-white/10 font-semibold transition-all">
                {t('landing.hero.listFleet')}
              </Link>
            </motion.div>

            {/* Quick stats */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-6"
            >
              {[
                { label: t('landing.hero.statVehicles'), value: PLATFORM_STATS.vehicles },
                { label: t('landing.hero.statFleetOwners'), value: PLATFORM_STATS.fleetOwners },
                { label: t('landing.hero.statCities'), value: PLATFORM_STATS.cities },
                { label: t('landing.hero.statRentals'), value: PLATFORM_STATS.completedRentals },
              ].map((stat) => (
                <div key={stat.label}>
                  <div className="text-2xl font-bold text-white">{stat.value}</div>
                  <div className="text-sm text-slate-400">{stat.label}</div>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Hero visual */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="hidden lg:block"
          >
            <div className="relative">
              <div className="w-full h-80 rounded-3xl bg-gradient-to-br from-orange-500/20 to-orange-700/10 border border-orange-500/20 flex items-center justify-center">
                <div className="grid grid-cols-3 gap-4 p-8">
                  {['🚛', '🚚', '🚐', '🏗️', '🚛', '🚌'].map((emoji, i) => (
                    <motion.div
                      key={i}
                      animate={{ y: [0, -8, 0] }}
                      transition={{ duration: 3, delay: i * 0.5, repeat: Infinity }}
                      className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center text-3xl backdrop-blur-sm border border-white/10"
                    >
                      {emoji}
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Floating cards */}
              <motion.div
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="absolute -top-4 -right-4 bg-white rounded-2xl p-4 shadow-xl border border-gray-100"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                    <CheckCircle className="text-green-600" size={20} />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-gray-900">{t('landing.hero.bookingConfirmed')}</div>
                    <div className="text-xs text-gray-500">Tata Ace · Mumbai</div>
                  </div>
                </div>
              </motion.div>

              <motion.div
                animate={{ y: [0, 5, 0] }}
                transition={{ duration: 3.5, delay: 1, repeat: Infinity }}
                className="absolute -bottom-4 -left-4 bg-white rounded-2xl p-4 shadow-xl border border-gray-100"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center">
                    <MapPin className="text-orange-600" size={20} />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-gray-900">{t('landing.hero.liveTracking')}</div>
                    <div className="text-xs text-gray-500">{t('landing.hero.eta')}</div>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2"
      >
        <ChevronDown className="text-white/50" size={28} />
      </motion.div>
    </section>
  )
}

/* ─── Vehicle Categories ────────────────────────────── */
function VehicleCategoriesSection() {
  const { t } = useTranslation()
  return (
    <section className="section-padding bg-gray-50">
      <div className="container-xl">
        <FadeIn>
          <div className="text-center mb-12">
            <span className="text-orange-500 font-semibold text-sm uppercase tracking-wider">{t('landing.categories.tag')}</span>
            <h2 className="mt-2 text-3xl md:text-4xl font-heading font-bold text-gray-900">
              {t('landing.categories.title')}
            </h2>
            <p className="mt-4 text-gray-500 max-w-2xl mx-auto">
              {t('landing.categories.subtitle')}
            </p>
          </div>
        </FadeIn>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {VEHICLE_CATEGORIES.map((cat, i) => (
            <FadeIn key={cat.value} delay={i * 0.05}>
              <Link
                to={`/vehicles?category=${cat.value}`}
                className="group bg-white rounded-2xl p-5 text-center border border-gray-100 card-hover cursor-pointer"
              >
                <div className="text-4xl mb-3">{cat.icon}</div>
                <h3 className="text-sm font-semibold text-gray-900 group-hover:text-orange-600 transition-colors">
                  {t(`vehicleCategory.${cat.value}`, { defaultValue: cat.label })}
                </h3>
                <p className="text-xs text-gray-400 mt-1">{t(`vehicleCategoryDesc.${cat.value}`, { defaultValue: cat.description })}</p>
              </Link>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ─── How it Works ─────────────────────────────────── */
function HowItWorksSection() {
  const { t } = useTranslation()
  const steps = [
    { step: '01', title: t('landing.howItWorks.step1Title'), desc: t('landing.howItWorks.step1Desc'), icon: '🔍' },
    { step: '02', title: t('landing.howItWorks.step2Title'), desc: t('landing.howItWorks.step2Desc'), icon: '📋' },
    { step: '03', title: t('landing.howItWorks.step3Title'), desc: t('landing.howItWorks.step3Desc'), icon: '💳' },
    { step: '04', title: t('landing.howItWorks.step4Title'), desc: t('landing.howItWorks.step4Desc'), icon: '📍' },
  ]
  return (
    <section id="how-it-works" className="section-padding bg-white">
      <div className="container-xl">
        <FadeIn>
          <div className="text-center mb-16">
            <span className="text-orange-500 font-semibold text-sm uppercase tracking-wider">{t('landing.howItWorks.tag')}</span>
            <h2 className="mt-2 text-3xl md:text-4xl font-heading font-bold text-gray-900">
              {t('landing.howItWorks.title')}
            </h2>
          </div>
        </FadeIn>
        <div className="grid md:grid-cols-4 gap-8">
          {steps.map((s, i) => (
            <FadeIn key={s.step} delay={i * 0.1}>
              <div className="relative text-center">
                {i < steps.length - 1 && (
                  <div className="hidden md:block absolute top-8 left-1/2 w-full h-0.5 bg-orange-100" />
                )}
                <div className="relative inline-flex">
                  <div className="w-16 h-16 rounded-2xl bg-orange-50 border-2 border-orange-100 flex items-center justify-center text-3xl mx-auto">
                    {s.icon}
                  </div>
                  <div className="absolute -top-2 -right-2 w-6 h-6 bg-orange-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                    {i + 1}
                  </div>
                </div>
                <h3 className="mt-4 font-heading font-semibold text-gray-900">{s.title}</h3>
                <p className="mt-2 text-sm text-gray-500 leading-relaxed">{s.desc}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ─── Features ─────────────────────────────────────── */
function FeaturesSection() {
  const { t } = useTranslation()
  const features = [
    { icon: Shield, title: t('landing.features.verifiedTitle'), desc: t('landing.features.verifiedDesc'), color: 'blue' },
    { icon: MapPin, title: t('landing.features.gpsTitle'), desc: t('landing.features.gpsDesc'), color: 'green' },
    { icon: Users, title: t('landing.features.driversTitle'), desc: t('landing.features.driversDesc'), color: 'purple' },
    { icon: Zap, title: t('landing.features.instantTitle'), desc: t('landing.features.instantDesc'), color: 'yellow' },
    { icon: CreditCard, title: t('landing.features.paymentsTitle'), desc: t('landing.features.paymentsDesc'), color: 'orange' },
    { icon: BarChart3, title: t('landing.features.fleetTitle'), desc: t('landing.features.fleetDesc'), color: 'teal' },
  ]
  const colorMap = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    orange: 'bg-orange-50 text-orange-600',
    teal: 'bg-teal-50 text-teal-600',
  }
  return (
    <section className="section-padding bg-gray-50">
      <div className="container-xl">
        <FadeIn>
          <div className="text-center mb-12">
            <span className="text-orange-500 font-semibold text-sm uppercase tracking-wider">{t('landing.features.tag')}</span>
            <h2 className="mt-2 text-3xl md:text-4xl font-heading font-bold text-gray-900">
              {t('landing.features.title')}
            </h2>
          </div>
        </FadeIn>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <FadeIn key={f.title} delay={i * 0.08}>
              <div className="bg-white rounded-2xl p-6 border border-gray-100 card-hover">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${colorMap[f.color]}`}>
                  <f.icon size={22} />
                </div>
                <h3 className="font-heading font-semibold text-gray-900 text-lg">{f.title}</h3>
                <p className="mt-2 text-gray-500 text-sm leading-relaxed">{f.desc}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ─── AI Features ──────────────────────────────────── */
function AIFeaturesSection() {
  const { t } = useTranslation()
  const aiFeatures = [
    { icon: Bot, title: t('landing.ai.recommendTitle'), desc: t('landing.ai.recommendDesc'), badge: t('landing.ai.recommendBadge'), color: 'from-purple-500 to-indigo-600' },
    { icon: TrendingUp, title: t('landing.ai.pricingTitle'), desc: t('landing.ai.pricingDesc'), badge: t('landing.ai.pricingBadge'), color: 'from-orange-500 to-red-500' },
    { icon: Wrench, title: t('landing.ai.maintenanceTitle'), desc: t('landing.ai.maintenanceDesc'), badge: t('landing.ai.maintenanceBadge'), color: 'from-green-500 to-teal-600' },
    { icon: MessageSquare, title: t('landing.ai.supportTitle'), desc: t('landing.ai.supportDesc'), badge: t('landing.ai.supportBadge'), color: 'from-blue-500 to-cyan-600' },
  ]
  return (
    <section className="section-padding bg-gradient-to-br from-slate-900 to-slate-800 relative overflow-hidden">
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0" style={{
          backgroundImage: 'radial-gradient(circle at 30px 30px, white 1px, transparent 0)',
          backgroundSize: '60px 60px'
        }} />
      </div>
      <div className="container-xl relative z-10">
        <FadeIn>
          <div className="text-center mb-12">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-500/20 text-orange-300 text-sm font-medium border border-orange-500/30 mb-4">
              <Bot size={14} />
              {t('landing.ai.badge')}
            </span>
            <h2 className="text-3xl md:text-4xl font-heading font-bold text-white">
              {t('landing.ai.titlePrefix')}{' '}
              <span className="text-orange-400">{t('landing.ai.titleHighlight')}</span>
            </h2>
            <p className="mt-4 text-slate-400 max-w-2xl mx-auto">
              {t('landing.ai.subtitle')}
            </p>
          </div>
        </FadeIn>
        <div className="grid md:grid-cols-2 gap-6">
          {aiFeatures.map((f, i) => (
            <FadeIn key={f.title} delay={i * 0.1}>
              <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-all">
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center flex-shrink-0`}>
                    <f.icon size={22} className="text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-heading font-semibold text-white">{f.title}</h3>
                      <span className="px-2 py-0.5 bg-orange-500/20 text-orange-300 text-xs rounded-full border border-orange-500/30">
                        {f.badge}
                      </span>
                    </div>
                    <p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
                  </div>
                </div>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ─── Testimonials ─────────────────────────────────── */
function TestimonialsSection() {
  const { t } = useTranslation()
  const testimonials = [
    { name: 'Ramesh Patel', role: t('landing.testimonials.role1'), avatar: 'RP', rating: 5, text: t('landing.testimonials.text1') },
    { name: 'Sunita Sharma', role: t('landing.testimonials.role2'), avatar: 'SS', rating: 5, text: t('landing.testimonials.text2') },
    { name: 'Arun Kumar', role: t('landing.testimonials.role3'), avatar: 'AK', rating: 5, text: t('landing.testimonials.text3') },
    { name: 'Priya Mehta', role: t('landing.testimonials.role4'), avatar: 'PM', rating: 5, text: t('landing.testimonials.text4') },
    { name: 'Suresh Nair', role: t('landing.testimonials.role5'), avatar: 'SN', rating: 5, text: t('landing.testimonials.text5') },
    { name: 'Deepak Singh', role: t('landing.testimonials.role6'), avatar: 'DS', rating: 5, text: t('landing.testimonials.text6') },
  ]
  return (
    <section className="section-padding bg-white">
      <div className="container-xl">
        <FadeIn>
          <div className="text-center mb-12">
            <span className="text-orange-500 font-semibold text-sm uppercase tracking-wider">{t('landing.testimonials.tag')}</span>
            <h2 className="mt-2 text-3xl md:text-4xl font-heading font-bold text-gray-900">
              {t('landing.testimonials.title')}
            </h2>
          </div>
        </FadeIn>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {testimonials.map((t, i) => (
            <FadeIn key={t.name} delay={i * 0.06}>
              <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100">
                <div className="flex items-center gap-1 mb-4">
                  {Array.from({ length: t.rating }).map((_, j) => (
                    <Star key={j} size={14} className="text-orange-400 fill-orange-400" />
                  ))}
                </div>
                <p className="text-gray-600 text-sm leading-relaxed mb-4">"{t.text}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center text-sm font-semibold text-orange-600">
                    {t.avatar}
                  </div>
                  <div>
                    <div className="font-medium text-gray-900 text-sm">{t.name}</div>
                    <div className="text-xs text-gray-500">{t.role}</div>
                  </div>
                </div>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ─── FAQ ──────────────────────────────────────────── */
function FAQSection() {
  const { t } = useTranslation()
  const faqs = [
    { q: t('landing.faq.q1'), a: t('landing.faq.a1') },
    { q: t('landing.faq.q2'), a: t('landing.faq.a2') },
    { q: t('landing.faq.q3'), a: t('landing.faq.a3') },
    { q: t('landing.faq.q4'), a: t('landing.faq.a4') },
    { q: t('landing.faq.q5'), a: t('landing.faq.a5') },
    { q: t('landing.faq.q6'), a: t('landing.faq.a6') },
    { q: t('landing.faq.q7'), a: t('landing.faq.a7') },
    { q: t('landing.faq.q8'), a: t('landing.faq.a8') },
  ]

  return (
    <section className="section-padding bg-gray-50">
      <div className="container-xl max-w-4xl">
        <FadeIn>
          <div className="text-center mb-12">
            <span className="text-orange-500 font-semibold text-sm uppercase tracking-wider">{t('landing.faq.tag')}</span>
            <h2 className="mt-2 text-3xl md:text-4xl font-heading font-bold text-gray-900">
              {t('landing.faq.title')}
            </h2>
          </div>
        </FadeIn>
        <div className="space-y-4">
          {faqs.map((faq, i) => (
            <FadeIn key={i} delay={i * 0.04}>
              <details className="group bg-white rounded-2xl border border-gray-100 overflow-hidden">
                <summary className="flex items-center justify-between p-6 cursor-pointer list-none font-medium text-gray-900 hover:text-orange-600">
                  {faq.q}
                  <ChevronDown size={18} className="text-gray-400 group-open:rotate-180 transition-transform flex-shrink-0 ml-4" />
                </summary>
                <div className="px-6 pb-6 text-gray-500 text-sm leading-relaxed border-t border-gray-50 pt-4">
                  {faq.a}
                </div>
              </details>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ─── CTA Section ──────────────────────────────────── */
function CTASection() {
  const { t } = useTranslation()
  return (
    <section className="py-20 bg-gradient-to-r from-orange-500 to-orange-600 relative overflow-hidden">
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-0 left-0 w-96 h-96 bg-white rounded-full -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-white rounded-full translate-x-1/2 translate-y-1/2" />
      </div>
      <div className="container-xl relative z-10 text-center">
        <FadeIn>
          <h2 className="text-3xl md:text-5xl font-heading font-bold text-white mb-6">
            {t('landing.cta.title')}
          </h2>
          <p className="text-orange-100 text-lg mb-8 max-w-2xl mx-auto">
            {t('landing.cta.subtitle')}
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link to="/vehicles" className="px-8 py-3.5 bg-white text-orange-600 rounded-lg font-semibold hover:bg-orange-50 transition-colors shadow-lg">
              {t('landing.cta.findVehicle')}
            </Link>
            <Link to="/register/fleet-owner" className="px-8 py-3.5 bg-orange-600 text-white rounded-lg font-semibold border-2 border-orange-400 hover:bg-orange-700 transition-colors">
              {t('landing.cta.listFleet')}
            </Link>
          </div>
        </FadeIn>
      </div>
    </section>
  )
}

/* ─── Main Page ─────────────────────────────────────── */
export default function LandingPage() {
  return (
    <>
      <HeroSection />
      <VehicleCategoriesSection />
      <HowItWorksSection />
      <FeaturesSection />
      <AIFeaturesSection />
      <TestimonialsSection />
      <FAQSection />
      <CTASection />
    </>
  )
}
