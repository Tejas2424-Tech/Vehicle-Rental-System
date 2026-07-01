import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Search, UserCheck, UserX, Loader2, ChevronDown, Eye } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { userAPI } from '@/services/api'
import toast from 'react-hot-toast'

const ROLE_COLORS = {
  customer: 'bg-blue-50 text-blue-700',
  fleet_owner: 'bg-orange-50 text-orange-700',
  driver: 'bg-purple-50 text-purple-700',
  business: 'bg-teal-50 text-teal-700',
  admin: 'bg-red-50 text-red-700',
}

export default function AdminUsers() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', search, role, page],
    queryFn: () => userAPI.adminList({ search, role: role || undefined, page }),
  })
  const users = data?.data?.data?.results || []
  const count = data?.data?.data?.count || 0
  const totalPages = Math.ceil(count / 20)

  const toggleMutation = useMutation({
    mutationFn: ({ id, action }) => userAPI.adminToggleActive(id, { action }),
    onSuccess: (_, vars) => {
      toast.success(vars.action === 'activate' ? t('admin.users.userActivated') : t('admin.users.userDeactivated'))
      queryClient.invalidateQueries(['admin-users'])
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('admin.users.actionFailed')),
  })

  const verifyMutation = useMutation({
    mutationFn: ({ id, status }) => userAPI.adminVerifyFleetOwner(id, { status }),
    onSuccess: () => {
      toast.success(t('admin.users.fleetOwnerUpdated'))
      queryClient.invalidateQueries(['admin-users'])
    },
    onError: (err) => toast.error(err.response?.data?.error?.message || t('admin.users.actionFailed')),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-gray-900">{t('admin.users.title')}</h1>
        <p className="text-gray-500 text-sm mt-1">{t('admin.users.totalUsers', { count })}</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder={t('admin.users.searchPlaceholder')}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
          />
        </div>
        <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1) }}
          className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none">
          <option value="">{t('admin.users.allRoles')}</option>
          <option value="customer">{t('roles.customer')}</option>
          <option value="fleet_owner">{t('roles.fleet_owner')}</option>
          <option value="driver">{t('roles.driver')}</option>
          <option value="business">{t('roles.business')}</option>
          <option value="admin">{t('roles.admin')}</option>
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-16 skeleton rounded-xl" />)}
        </div>
      ) : users.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
          <p className="text-gray-400 text-sm">{t('admin.users.noUsers')}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="divide-y divide-gray-50">
            {users.map((user) => (
              <motion.div key={user.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="px-6 py-4 flex items-center gap-4">
                  {/* Avatar */}
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
                    {(user.full_name || user.email)?.[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-gray-900 text-sm truncate">{user.full_name || '—'}</p>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${ROLE_COLORS[user.role] || 'bg-gray-50 text-gray-600'}`}>
                        {t(`roles.${user.role}`, { defaultValue: user.role })}
                      </span>
                      {!user.is_active && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-red-50 text-red-700 flex-shrink-0">{t('admin.users.inactive')}</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 truncate">{user.email} · {t('admin.users.joined')} {new Date(user.date_joined).toLocaleDateString('en-IN')}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button onClick={() => setExpanded(expanded === user.id ? null : user.id)}
                      className="p-2 rounded-lg hover:bg-gray-100 transition-colors text-gray-400">
                      <ChevronDown size={15} className={`transition-transform ${expanded === user.id ? 'rotate-180' : ''}`} />
                    </button>
                    <button
                      onClick={() => toggleMutation.mutate({ id: user.id, action: user.is_active ? 'deactivate' : 'activate' })}
                      disabled={toggleMutation.isPending}
                      className={`p-2 rounded-lg transition-colors ${user.is_active ? 'hover:bg-red-50 text-red-400 hover:text-red-600' : 'hover:bg-green-50 text-green-400 hover:text-green-600'}`}
                    >
                      {toggleMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : user.is_active ? <UserX size={15} /> : <UserCheck size={15} />}
                    </button>
                  </div>
                </div>

                {/* Expanded details */}
                {expanded === user.id && (
                  <div className="px-6 pb-4 bg-gray-50/50 border-t border-gray-100">
                    <div className="grid sm:grid-cols-3 gap-4 py-4 text-sm">
                      <div>
                        <p className="text-xs text-gray-400 mb-0.5">{t('admin.users.phone')}</p>
                        <p className="text-gray-700">{user.phone_number || '—'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400 mb-0.5">{t('admin.users.emailVerified')}</p>
                        <p className={user.is_email_verified ? 'text-green-600' : 'text-red-500'}>
                          {user.is_email_verified ? t('admin.users.yes') : t('admin.users.no')}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400 mb-0.5">{t('admin.users.lastLogin')}</p>
                        <p className="text-gray-700">{user.last_login ? new Date(user.last_login).toLocaleDateString('en-IN') : t('admin.users.never')}</p>
                      </div>
                    </div>
                    {user.role === 'fleet_owner' && user.fleet_owner_profile && (
                      <div className="border-t border-gray-100 pt-3 flex items-center gap-3">
                        <span className="text-xs text-gray-500">{t('admin.users.fleetOwnerVerification')}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          user.fleet_owner_profile.verification_status === 'approved' ? 'bg-green-50 text-green-700' :
                          user.fleet_owner_profile.verification_status === 'rejected' ? 'bg-red-50 text-red-700' :
                          'bg-yellow-50 text-yellow-700'
                        }`}>{t(`status.${user.fleet_owner_profile.verification_status}`, { defaultValue: user.fleet_owner_profile.verification_status })}</span>
                        {user.fleet_owner_profile.verification_status === 'pending' && (
                          <div className="flex gap-2 ml-auto">
                            <button
                              onClick={() => verifyMutation.mutate({ id: user.fleet_owner_profile.id, status: 'approved' })}
                              disabled={verifyMutation.isPending}
                              className="px-3 py-1.5 bg-green-600 text-white text-xs rounded-lg font-medium hover:bg-green-700 disabled:opacity-50"
                            >
                              {t('admin.users.approve')}
                            </button>
                            <button
                              onClick={() => verifyMutation.mutate({ id: user.fleet_owner_profile.id, status: 'rejected' })}
                              disabled={verifyMutation.isPending}
                              className="px-3 py-1.5 bg-red-600 text-white text-xs rounded-lg font-medium hover:bg-red-700 disabled:opacity-50"
                            >
                              {t('admin.users.reject')}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Pagination */}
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
    </div>
  )
}
