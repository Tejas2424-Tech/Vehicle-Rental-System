"""Central pricing engine — the single source of truth for every quote.

Both :class:`PriceCalculatorView` and the booking creation path call
:func:`quote_for_vehicle`, so the arithmetic lives in exactly one place and reads all
its rates from the database (``PlatformPricingConfig`` + the vehicle's ``VehiclePricing``)
— no hardcoded GST or commission constants.

Backward compatible: a vehicle without a ``VehiclePricing`` row falls back to its flat
``price_per_day`` / ``driver_cost_per_day`` fields, reproducing the previous behaviour.
"""
from decimal import Decimal, ROUND_HALF_UP

TWO_PLACES = Decimal('0.01')


def _money(value):
    return Decimal(str(value)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _get_pricing(vehicle):
    try:
        pricing = vehicle.pricing
        return pricing if pricing.is_active else None
    except Exception:
        return None


def _distance_amount(pricing, distance_km, trip_type):
    """Charge for distance travelled using the matching slab, else the base per-km rate.

    Returns ``(amount, commission_pct_override_or_None)``.
    """
    distance_km = Decimal(str(distance_km or 0))
    if distance_km <= 0:
        return Decimal('0'), None
    if pricing is not None:
        slabs = pricing.distance_slabs.all()
        if trip_type:
            slabs = [s for s in slabs if s.trip_type == trip_type]
        else:
            slabs = list(slabs)
        for slab in slabs:
            if slab.matches(distance_km):
                return _money(distance_km * slab.rate_per_km), slab.commission_percentage
        # No slab matched — fall back to the vehicle base per-km rate.
        if pricing.base_rate_per_km:
            return _money(distance_km * pricing.base_rate_per_km), None
    return Decimal('0'), None


def quote_for_vehicle(vehicle, days, *, distance_km=0, trip_type=None, with_driver=False):
    """Compute a full, itemised quote for a vehicle.

    All rates are read live from the DB. Returns a dict with the customer-facing
    breakdown plus owner-side economics (payout and profit).
    """
    from .pricing_models import PlatformPricingConfig

    days = max(1, int(days))
    config = PlatformPricingConfig.get_solo()
    gst_rate = Decimal(str(config.gst_rate))
    platform_rate = Decimal(str(config.platform_commission_rate))

    pricing = _get_pricing(vehicle)

    # Base rental (driver included). Uses week/month tiering on the Vehicle, which stays
    # in sync because VehiclePricing writes its computed rate onto Vehicle.price_per_day.
    base_amount = _money(vehicle.get_effective_price(days))

    # Driver is already baked into the base rate (driver-inclusive pricing), so it is not
    # billed as a separate line. Kept at 0 for backward compatibility with callers/booking.
    driver_amount = Decimal('0')

    # Distance charge (optional — only when a distance is supplied).
    distance_amt, _slab_commission = _distance_amount(pricing, distance_km, trip_type)

    subtotal = _money(base_amount + driver_amount + distance_amt)
    gst = _money(subtotal * gst_rate)
    platform_fee = _money(subtotal * platform_rate)
    security_deposit = _money(vehicle.security_deposit or 0)
    total = _money(subtotal + gst + platform_fee + security_deposit)
    owner_payout = _money(subtotal - platform_fee)

    # Owner economics — only knowable when the owner has a pricing sheet. Operating cost
    # is already driver-inclusive, so the driver is not added again here.
    owner_operating_cost = None
    owner_profit = None
    if pricing is not None:
        owner_operating_cost = _money(pricing.operating_cost_per_day * days)
        owner_profit = _money(owner_payout - owner_operating_cost)

    return {
        'days': days,
        'distance_km': float(distance_km or 0),
        'trip_type': trip_type,
        'with_driver': with_driver,
        'base_amount': float(base_amount),
        'driver_amount': float(driver_amount),
        'distance_amount': float(distance_amt),
        'subtotal': float(subtotal),
        'gst_rate': float(gst_rate),
        'gst': float(gst),
        'platform_commission_rate': float(platform_rate),
        'platform_fee': float(platform_fee),
        'security_deposit': float(security_deposit),
        'total': float(total),
        'owner_payout': float(owner_payout),
        'owner_operating_cost': float(owner_operating_cost) if owner_operating_cost is not None else None,
        'owner_profit': float(owner_profit) if owner_profit is not None else None,
        'price_breakdown': {
            'per_day': float(vehicle.price_per_day),
            'per_week': float(vehicle.price_per_week or 0),
            'per_month': float(vehicle.price_per_month or 0),
            'per_km': float(vehicle.price_per_km or 0),
        },
    }


def preview_pricing(pricing_inputs):
    """Compute the live "cost → rate → profit" preview for the owner's config form.

    ``pricing_inputs`` is a dict of raw form values (unsaved). Returns the per-day
    operating cost, commission, buffer, customer rate, and profit — the numbers shown
    live as the owner types. No DB writes.
    """
    from .pricing_models import CommissionType

    def dec(key, default='0'):
        val = pricing_inputs.get(key)
        if val in (None, ''):
            val = default
        return Decimal(str(val))

    fuel = dec('fuel_cost_per_day')
    maintenance = dec('maintenance_per_day')
    misc = dec('misc_cost_per_day')
    driver_bata = dec('driver_bata_per_day')
    # Driver-inclusive operating cost — matches the rate cards (owner cost includes driver).
    operating = _money(fuel + driver_bata + maintenance + misc)

    is_manual = bool(pricing_inputs.get('is_manual_override'))
    manual_rate = pricing_inputs.get('manual_customer_rate_per_day')

    if is_manual and manual_rate not in (None, ''):
        customer_rate = _money(manual_rate)
        commission = _money(customer_rate - operating)
        buffer = Decimal('0')
    else:
        commission_type = pricing_inputs.get('commission_type') or CommissionType.PERCENTAGE
        if commission_type == CommissionType.FLAT:
            commission = _money(dec('owner_commission_flat'))
        else:
            commission = _money(operating * (dec('owner_commission_percentage') / Decimal('100')))
        buffer_base = operating + commission
        buffer = _money(
            buffer_base * (dec('toll_permit_buffer_percentage') / Decimal('100'))
            + dec('toll_permit_buffer_flat')
        )
        customer_rate = _money(operating + commission + buffer)

    profit = _money(customer_rate - operating)

    return {
        'operating_cost_per_day': float(operating),
        'driver_bata_per_day': float(driver_bata),
        'commission_per_day': float(commission),
        'buffer_per_day': float(buffer),
        'customer_rate_per_day': float(customer_rate),
        'owner_profit_per_day': float(profit),
        # Driver is already included in the customer rate — kept for backward compat.
        'customer_rate_with_driver_per_day': float(customer_rate),
        'is_manual_override': is_manual,
    }
