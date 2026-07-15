/**
 * Payload suffix for a reference row — "(1T)", "(20-100T)", "(6-10 m3)".
 *
 * Returns '' when the label already carries the payload (e.g. "Trailer (32T)"), so the
 * picker never reads "Trailer (32T) (32T)".
 */
export function referencePayloadSuffix(d) {
  const payload = d.payload_label || (d.payload_tons ? `${Number(d.payload_tons)}T` : '')
  if (!payload || d.label.includes(payload)) return ''
  return ` (${payload})`
}

/**
 * Map a transport rate-card reference default onto pricing-form inputs.
 *
 * Two details keep the generated suggestion equal to the card's advertised customer rate:
 *  - The card's `owner_cost_per_day` carries overheads (tolls, permits, insurance) beyond
 *    fuel + driver + maintenance. That remainder is carried as `misc` so the operating
 *    cost adds up to the card's owner cost instead of falling short.
 *  - The card's customer rate is owner cost + commission with no separate buffer, so the
 *    buffer starts at 0. Owners can raise it; the formula still supports it.
 */
export function referenceToPricingInputs(d) {
  const num = (v) => Number(v || 0)

  // Quote-on-request rows (crane / dumper / mixer) carry no rate in the master list.
  // Clear the costs so the owner types their own instead of inheriting a misleading zero.
  if (d.is_custom) {
    return {
      fuel_cost_per_day: 0,
      driver_bata_per_day: 0,
      maintenance_per_day: 0,
      misc_cost_per_day: 0,
      base_rate_per_km: 0,
      commission_type: 'percentage',
      owner_commission_percentage: 0,
      toll_permit_buffer_percentage: 0,
    }
  }

  const fuel = num(d.fuel_cost_per_day)
  const driver = num(d.driver_bata_per_day)
  const maintenance = num(d.maintenance_per_day)
  const misc = Math.max(0, num(d.owner_cost_per_day) - (fuel + driver + maintenance))

  return {
    fuel_cost_per_day: fuel,
    driver_bata_per_day: driver,
    maintenance_per_day: maintenance,
    misc_cost_per_day: misc,
    base_rate_per_km: num(d.rate_per_km),
    commission_type: 'percentage',
    owner_commission_percentage: num(d.default_commission_percentage),
    toll_permit_buffer_percentage: 0,
  }
}
