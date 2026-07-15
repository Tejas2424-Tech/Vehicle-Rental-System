"""Seed platform pricing config + rate-card reference defaults, and backfill
a VehiclePricing sheet for every existing vehicle (preserving current prices).
"""
from decimal import Decimal
from django.conf import settings
from django.db import migrations


# Reference defaults transcribed from the transport rate cards. Reference only —
# used to pre-fill an owner's form, never read at booking time.
# (code, label, category, payload, mileage, tank, driver_bata, fuel/day, maint,
#  owner_cost, customer_rate, profit, best_use)
RATE_CARD = [
    ('tata_ace_1t',       'Tata Ace (1T)',       'tata_ace',        1.0,  19.5,  30,  700,  1200,  300,  2200,  2700,  500,  'Local'),
    ('intra_v50_1_5t',    'Intra V50 (1.5T)',    'mini_truck',      1.5,  18.0,  35,  700,  1500,  350,  2800,  3400,  600,  'FMCG'),
    ('tata_407_2_5t',     'Tata 407 (2.5T)',     'pickup_truck',    2.5,  10.0,  60,  900,  2600,  500,  4000,  4800,  800,  'Logistics'),
    ('tata_709_5t',       'Tata 709 (5T)',       None,              5.0,  7.5,   90,  1000, 4500,  700,  6500,  7800,  1300, 'Industrial'),
    ('truck_17ft_7t',     '17 Ft Truck (7T)',    'container_truck', 7.0,  5.5,   160, 1100, 6000,  1000, 8500,  10000, 1500, 'Construction'),
    ('truck_19ft_9t',     '19 Ft Truck (9T)',    'container_truck', 9.0,  5.0,   200, 1200, 7200,  1100, 10500, 12200, 1700, 'Heavy'),
    ('truck_22ft_10t',    '22 Ft Truck (10T)',   'container_truck', 10.0, 4.5,   220, 1200, 8000,  1300, 12000, 14000, 2000, 'Intercity'),
    ('wheeler_6_16t',     '6 Wheeler (16T)',     None,              16.0, 3.5,   300, 1300, 11500, 1700, 16500, 19500, 3000, 'Bulk'),
    ('wheeler_10_20t',    '10 Wheeler (20T)',    None,              20.0, 3.15,  365, 1500, 14500, 2000, 20000, 23500, 3500, 'Steel'),
    ('trailer_32t',       'Trailer (32T)',       'trailer',         32.0, 2.75,  450, 1800, 21000, 3000, 30000, 35000, 5000, 'Container'),
    ('trailer_40t',       'Trailer (40T)',       'trailer',         40.0, 2.4,   550, 2000, 25000, 4000, 36000, 42000, 6000, 'Long haul'),
    ('heavy_trailer_50t', 'Heavy Trailer (50T)', 'trailer',         50.0, 2.15,  600, 2200, 31000, 5000, 45000, 52000, 7000, 'ODC'),
]

# Per-km rates from the card (₹/km column).
RATE_PER_KM = {
    'tata_ace_1t': 22, 'intra_v50_1_5t': 26, 'tata_407_2_5t': 32, 'tata_709_5t': 42,
    'truck_17ft_7t': 48, 'truck_19ft_9t': 54, 'truck_22ft_10t': 60, 'wheeler_6_16t': 72,
    'wheeler_10_20t': 85, 'trailer_32t': 105, 'trailer_40t': 120, 'heavy_trailer_50t': 140,
}


def seed(apps, schema_editor):
    PlatformPricingConfig = apps.get_model('vehicles', 'PlatformPricingConfig')
    CategoryPricingDefault = apps.get_model('vehicles', 'CategoryPricingDefault')
    VehiclePricing = apps.get_model('vehicles', 'VehiclePricing')
    Vehicle = apps.get_model('vehicles', 'Vehicle')

    # 1. Platform config singleton from current settings constants.
    PlatformPricingConfig.objects.update_or_create(
        singleton_id=1,
        defaults={
            'gst_rate': Decimal(str(settings.GST_RATE)),
            'platform_commission_rate': Decimal(str(settings.PLATFORM_COMMISSION_RATE)),
        },
    )

    # 2. Category reference defaults.
    for order, row in enumerate(RATE_CARD):
        (code, label, category, payload, mileage, tank, driver, fuel, maint,
         owner_cost, customer, profit, best_use) = row
        commission_pct = round(profit / owner_cost * 100, 2) if owner_cost else 0
        CategoryPricingDefault.objects.update_or_create(
            code=code,
            defaults={
                'label': label,
                'vehicle_category': category,
                'payload_tons': Decimal(str(payload)),
                'mileage_kmpl': Decimal(str(mileage)),
                'tank_liters': tank,
                'fuel_type': 'diesel',
                'rate_per_km': Decimal(str(RATE_PER_KM[code])),
                'fuel_cost_per_day': Decimal(str(fuel)),
                'driver_bata_per_day': Decimal(str(driver)),
                'maintenance_per_day': Decimal(str(maint)),
                'owner_cost_per_day': Decimal(str(owner_cost)),
                'suggested_customer_rate_per_day': Decimal(str(customer)),
                'suggested_profit_per_day': Decimal(str(profit)),
                'default_commission_percentage': Decimal(str(commission_pct)),
                'best_use': best_use,
                'display_order': order,
            },
        )

    # 3. Backfill a pricing sheet for existing vehicles — as a manual override set to
    #    the current listing price, so displayed prices don't change.
    for vehicle in Vehicle.objects.all():
        if VehiclePricing.objects.filter(vehicle=vehicle).exists():
            continue
        rate = vehicle.price_per_day or Decimal('0')
        VehiclePricing.objects.create(
            vehicle=vehicle,
            driver_bata_per_day=vehicle.driver_cost_per_day or Decimal('0'),
            base_rate_per_km=vehicle.price_per_km or Decimal('0'),
            is_manual_override=True,
            manual_customer_rate_per_day=rate,
            manual_override_reason='Imported from existing listing price.',
            computed_operating_cost_per_day=Decimal('0'),
            computed_customer_rate_per_day=rate,
            computed_owner_profit_per_day=rate,
        )


def unseed(apps, schema_editor):
    CategoryPricingDefault = apps.get_model('vehicles', 'CategoryPricingDefault')
    PlatformPricingConfig = apps.get_model('vehicles', 'PlatformPricingConfig')
    CategoryPricingDefault.objects.all().delete()
    PlatformPricingConfig.objects.all().delete()
    # VehiclePricing rows are left in place (safe; they mirror listing prices).


class Migration(migrations.Migration):

    dependencies = [
        ('vehicles', '0002_categorypricingdefault_platformpricingconfig_and_more'),
    ]

    operations = [
        migrations.RunPython(seed, unseed),
    ]
