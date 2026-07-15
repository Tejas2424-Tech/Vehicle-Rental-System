"""Recompute cached pricing for existing non-manual VehiclePricing rows.

Operating cost is now driver-inclusive (fuel + driver + maintenance + misc), so the
generated customer rate matches the transport rate cards. Re-derive the cached
``computed_*`` fields and re-sync ``Vehicle.price_per_day`` for auto-priced rows.
Manual-override rows keep their fixed customer rate and are left untouched.
"""
from decimal import Decimal, ROUND_HALF_UP
from django.db import migrations

TWO_PLACES = Decimal('0.01')


def _money(value):
    return Decimal(str(value)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def recompute(apps, schema_editor):
    VehiclePricing = apps.get_model('vehicles', 'VehiclePricing')
    Vehicle = apps.get_model('vehicles', 'Vehicle')

    for p in VehiclePricing.objects.filter(is_manual_override=False):
        operating = _money(
            p.fuel_cost_per_day + p.driver_bata_per_day
            + p.maintenance_per_day + p.misc_cost_per_day
        )
        if p.commission_type == 'flat':
            commission = _money(p.owner_commission_flat)
        else:
            commission = _money(operating * (p.owner_commission_percentage / Decimal('100')))
        buffer = _money(
            (operating + commission) * (p.toll_permit_buffer_percentage / Decimal('100'))
            + p.toll_permit_buffer_flat
        )
        customer_rate = _money(operating + commission + buffer)

        p.computed_operating_cost_per_day = operating
        p.computed_customer_rate_per_day = customer_rate
        p.computed_owner_profit_per_day = _money(customer_rate - operating)
        p.save(update_fields=[
            'computed_operating_cost_per_day', 'computed_customer_rate_per_day',
            'computed_owner_profit_per_day', 'updated_at',
        ])
        Vehicle.objects.filter(pk=p.vehicle_id).update(
            price_per_day=customer_rate,
            price_per_km=p.base_rate_per_km,
            driver_cost_per_day=p.driver_bata_per_day,
        )


def noop(apps, schema_editor):
    # Irreversible in a meaningful sense; leave recomputed values in place.
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('vehicles', '0003_seed_pricing_defaults'),
    ]

    operations = [
        migrations.RunPython(recompute, noop),
    ]
