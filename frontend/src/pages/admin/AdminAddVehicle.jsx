import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Upload, Loader2, ArrowLeft, Plus, X, CheckCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { vehicleAPI, userAPI } from '@/services/api'
import { VEHICLE_CATEGORIES, FUEL_TYPES } from '@/constants'
import toast from 'react-hot-toast'

export default function AdminAddVehicle() {
  const { t } = useTranslation()
  const [images, setImages] = useState([])
  const [step, setStep] = useState(1)
  const [createdVehicleId, setCreatedVehicleId] = useState(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const schema = z.object({
    name: z.string().min(2, t('vehicleForm.validation.nameShort')),
    category: z.string().min(1, t('vehicleForm.validation.selectCategory')),
    brand: z.string().min(1, t('vehicleForm.validation.brandRequired')),
    model: z.string().min(1, t('vehicleForm.validation.modelRequired')),
    year: z.number().min(1990).max(2030),
    registration_number: z.string().min(5, t('vehicleForm.validation.regInvalid')),
    fuel_type: z.string().min(1, t('vehicleForm.validation.selectFuel')),
    capacity_tons: z.number().min(0.1).optional(),
    price_per_day: z.number().min(100, t('vehicleForm.validation.minPrice')),
    price_per_week: z.number().optional(),
    price_per_month: z.number().optional(),
    security_deposit: z.number().min(0).default(0),
    location_city: z.string().min(1, t('vehicleForm.validation.cityRequired')),
    location_state: z.string().min(1, t('vehicleForm.validation.stateRequired')),
    driver_available: z.boolean().default(false),
    driver_cost_per_day: z.number().optional(),
    has_gps: z.boolean().default(false),
    has_ac: z.boolean().default(false),
    description: z.string().optional(),
  })

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { driver_available: false, has_gps: false, has_ac: false, security_deposit: 0 },
  })

  const driverAvailable = watch('driver_available')

  const createMutation = useMutation({
    mutationFn: vehicleAPI.adminCreate,
    onSuccess: (res) => {
      const vehicleId = res.data.data.id
      setCreatedVehicleId(vehicleId)
      if (images.length > 0) {
        uploadImages(vehicleId)
      } else {
        toast.success(t('admin.addVehicle.created'))
        navigate('/admin/vehicles')
      }
    },
    onError: (err) => {
      const details = err.response?.data?.error?.details
      if (details) {
        const first = Object.values(details)[0]
        toast.error(Array.isArray(first) ? first[0] : first)
      } else {
        toast.error(err.response?.data?.error?.message || t('vehicleForm.addFailed'))
      }
    },
  })

  const uploadImages = async (vehicleId) => {
    const formData = new FormData()
    images.forEach((img) => formData.append('images', img.file))
    formData.append('is_primary', 'true')
    try {
      await vehicleAPI.uploadImages(vehicleId, formData)
      toast.success(t('admin.addVehicle.created'))
    } catch (err) {
      toast.error(err.response?.data?.error?.message || t('vehicleForm.imageUploadFailed'))
    }
    navigate('/admin/vehicles')
  }

  const onSubmit = (data) => {
    const payload = {
      ...data,
      year: Number(data.year),
      price_per_day: Number(data.price_per_day),
      price_per_week: data.price_per_week ? Number(data.price_per_week) : undefined,
      price_per_month: data.price_per_month ? Number(data.price_per_month) : undefined,
      security_deposit: Number(data.security_deposit || 0),
      capacity_tons: data.capacity_tons ? Number(data.capacity_tons) : undefined,
      driver_cost_per_day: data.driver_cost_per_day ? Number(data.driver_cost_per_day) : undefined,
    }
    createMutation.mutate(payload)
  }

  const handleImageSelect = (e) => {
    const files = Array.from(e.target.files)
    const newImages = files.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
      id: Math.random().toString(36),
    }))
    setImages((prev) => [...prev, ...newImages].slice(0, 10))
  }

  const removeImage = (id) => {
    setImages((prev) => prev.filter((img) => img.id !== id))
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">{t('vehicleForm.addTitle')}</h1>
          <p className="text-gray-500 text-sm">{t('admin.addVehicle.subtitle')}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Basic Info */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-5">
          <h2 className="font-heading font-semibold text-gray-900">{t('vehicleForm.vehicleInfo')}</h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.name')} *</label>
              <input {...register('name')} type="text" placeholder={t('vehicleForm.namePlaceholder')}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
              {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.category')} *</label>
              <select {...register('category')}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500">
                <option value="">{t('vehicleForm.selectCategory')}</option>
                {VEHICLE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{t(`vehicleCategory.${c.value}`, { defaultValue: c.label })}</option>)}
              </select>
              {errors.category && <p className="mt-1 text-xs text-red-500">{errors.category.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.brand')} *</label>
              <input {...register('brand')} type="text" placeholder={t('vehicleForm.brandPlaceholder')}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
              {errors.brand && <p className="mt-1 text-xs text-red-500">{errors.brand.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.model')} *</label>
              <input {...register('model')} type="text" placeholder={t('vehicleForm.modelPlaceholder')}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.year')} *</label>
              <input {...register('year', { valueAsNumber: true })} type="number" min="1990" max="2030" placeholder="2020"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.registration')} *</label>
              <input {...register('registration_number')} type="text" placeholder="MH01AB1234"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
              {errors.registration_number && <p className="mt-1 text-xs text-red-500">{errors.registration_number.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.fuelType')} *</label>
              <select {...register('fuel_type')}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500">
                {FUEL_TYPES.map((f) => <option key={f.value} value={f.value}>{t(`fuelType.${f.value}`, { defaultValue: f.label })}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.capacity')}</label>
              <input {...register('capacity_tons', { valueAsNumber: true })} type="number" step="0.1" placeholder="2.5"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-5">
          <h2 className="font-heading font-semibold text-gray-900">{t('vehicleForm.pricing')}</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.pricePerDay')} *</label>
              <input {...register('price_per_day', { valueAsNumber: true })} type="number" placeholder="2000"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
              {errors.price_per_day && <p className="mt-1 text-xs text-red-500">{errors.price_per_day.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.pricePerWeek')}</label>
              <input {...register('price_per_week', { valueAsNumber: true })} type="number" placeholder="12000"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.pricePerMonth')}</label>
              <input {...register('price_per_month', { valueAsNumber: true })} type="number" placeholder="45000"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.securityDeposit')}</label>
              <input {...register('security_deposit', { valueAsNumber: true })} type="number" placeholder="5000"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
            </div>
          </div>
        </div>

        {/* Location */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-5">
          <h2 className="font-heading font-semibold text-gray-900">{t('vehicleForm.location')}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.city')} *</label>
              <input {...register('location_city')} type="text" placeholder="Mumbai"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
              {errors.location_city && <p className="mt-1 text-xs text-red-500">{errors.location_city.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.state')} *</label>
              <input {...register('location_state')} type="text" placeholder="Maharashtra"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
            </div>
          </div>
        </div>

        {/* Features */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-5">
          <h2 className="font-heading font-semibold text-gray-900">{t('vehicleForm.features')}</h2>
          <div className="flex flex-wrap gap-4">
            {[
              { key: 'driver_available', label: t('vehicleForm.driverAvailable') },
              { key: 'has_gps', label: t('vehicleForm.gpsTracking') },
              { key: 'has_ac', label: t('vehicleForm.airConditioned') },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <input {...register(key)} type="checkbox"
                  className="w-4 h-4 text-orange-500 border-gray-300 rounded focus:ring-orange-500" />
                <span className="text-sm font-medium text-gray-700">{label}</span>
              </label>
            ))}
          </div>
          {driverAvailable && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.driverCost')}</label>
              <input {...register('driver_cost_per_day', { valueAsNumber: true })} type="number" placeholder="600"
                className="w-48 px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500" />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('vehicleForm.description')}</label>
            <textarea {...register('description')} rows={3} placeholder={t('vehicleForm.descriptionPlaceholder')}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 resize-none" />
          </div>
        </div>

        {/* Images */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-5">
          <h2 className="font-heading font-semibold text-gray-900">{t('vehicleForm.photos')}</h2>
          <div
            onClick={() => document.getElementById('admin-image-upload').click()}
            className="border-2 border-dashed border-gray-200 rounded-2xl p-8 text-center cursor-pointer hover:border-orange-300 hover:bg-orange-50/30 transition-all"
          >
            <Upload size={32} className="text-gray-300 mx-auto mb-3" />
            <p className="font-medium text-gray-600 text-sm">{t('vehicleForm.uploadPhotos')}</p>
            <p className="text-xs text-gray-400 mt-1">{t('vehicleForm.uploadHint')}</p>
            <input id="admin-image-upload" type="file" accept="image/*" multiple className="hidden" onChange={handleImageSelect} />
          </div>
          {images.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {images.map((img, i) => (
                <div key={img.id} className="relative group">
                  <img src={img.preview} alt="" className="w-full h-20 object-cover rounded-xl" />
                  {i === 0 && <span className="absolute bottom-1 left-1 bg-orange-500 text-white text-xs px-1.5 py-0.5 rounded">{t('vehicleForm.primary')}</span>}
                  <button type="button" onClick={() => removeImage(img.id)}
                    className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <X size={10} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Submit */}
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => navigate(-1)}
            className="flex-1 px-6 py-3.5 rounded-xl border-2 border-gray-200 text-gray-600 font-semibold hover:border-gray-300 transition-colors">
            {t('vehicleForm.cancel')}
          </button>
          <button type="submit" disabled={createMutation.isPending}
            className="flex-1 btn-primary flex items-center justify-center gap-2 py-3.5">
            {createMutation.isPending ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle size={18} />}
            {createMutation.isPending ? t('admin.addVehicle.creating') : t('admin.addVehicle.createVehicle')}
          </button>
        </div>
      </form>
    </div>
  )
}