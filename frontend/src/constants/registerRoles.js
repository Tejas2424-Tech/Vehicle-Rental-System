// Single source of truth for the registration role chooser + per-role register pages.
// `value` is the backend role; `slug` is the URL segment used at /register/<slug>.

export const ROLES = [
  { value: 'customer', slug: 'customer', labelKey: 'auth.register.roles.customer.label', descKey: 'auth.register.roles.customer.desc', icon: '👤' },
  { value: 'fleet_owner', slug: 'fleet-owner', labelKey: 'auth.register.roles.fleet_owner.label', descKey: 'auth.register.roles.fleet_owner.desc', icon: '🚛' },
  { value: 'driver', slug: 'driver', labelKey: 'auth.register.roles.driver.label', descKey: 'auth.register.roles.driver.desc', icon: '🚗' },
]

export const slugToRole = Object.fromEntries(ROLES.map((r) => [r.slug, r.value]))
export const roleToSlug = Object.fromEntries(ROLES.map((r) => [r.value, r.slug]))
export const roleMeta = Object.fromEntries(ROLES.map((r) => [r.value, r]))
