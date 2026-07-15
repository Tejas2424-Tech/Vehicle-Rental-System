"""Seed the Fleetora Vehicle Pricing Master (Suggested) — all 25 reference vehicles.

The 12 rows seeded by 0003 already match this master list exactly (same base Rs/KM and
customer rate), so they are only re-labelled and re-ordered to the master's numbering.
Thirteen rows are added: 10 priced, plus 3 quote-on-request rows (crane / dumper / mixer)
whose payload and rates the master lists as "Custom".

The master gives no fuel/driver/maintenance split. For the 10 new priced rows those were
interpolated against the customer rate between the two bracketing existing cards, then the
owner cost was set so that owner cost + commission reproduces the master's customer rate
exactly. Every derived row lands inside the existing cards' owner/customer band
(0.815-0.865). They are estimates and are editable in Admin -> Pricing.
"""
from django.db import migrations

# code, label, order, payload, payload_label, rs/km, fuel, driver, maint,
# owner, customer, profit, commission%, best_use, category, is_custom
MASTER = [
    ('tata_ace_1t',          'Tata Ace Gold',          1,  1.00, None, 22,  1200,  700,  300,  2200,  2700,  500, 22.73, 'Local Delivery',        'tata_ace',        False),
    ('mahindra_jeeto_0_7t',  'Mahindra Jeeto',         2,  0.70, None, 18,  1022,  596,  256,  1874,  2300,  426, 22.73, 'Grocery',               'mini_truck',      False),
    ('al_dost_1_25t',        'Ashok Leyland Dost',     3,  1.25, None, 24,  1329,  700,  321,  2457,  3000,  543, 22.10, 'FMCG',                  'mini_truck',      False),
    ('tata_intra_v30_1_3t',  'Tata Intra V30',         4,  1.30, None, 25,  1414,  700,  336,  2629,  3200,  571, 21.72, 'Courier',               'mini_truck',      False),
    ('intra_v50_1_5t',       'Tata Intra V50',         5,  1.50, None, 26,  1500,  700,  350,  2800,  3400,  600, 21.43, 'FMCG',                  'mini_truck',      False),
    ('bolero_pickup_1_5t',   'Mahindra Bolero Pickup', 6,  1.50, None, 27,  1657,  729,  371,  2971,  3600,  629, 21.17, 'Agriculture',           'pickup_truck',    False),
    ('tata_yodha_2t',        'Tata Yodha Pickup',      7,  2.00, None, 30,  2129,  814,  436,  3486,  4200,  714, 20.48, 'Construction Material', 'pickup_truck',    False),
    ('tata_407_2_5t',        'Tata 407 Gold',          8,  2.50, None, 32,  2600,  900,  500,  4000,  4800,  800, 20.00, 'Logistics',             'pickup_truck',    False),
    ('eicher_pro_2049_3_5t', 'Eicher Pro 2049',        9,  3.50, None, 36,  3233,  933,  567,  4833,  5800,  967, 20.01, 'Distribution',          'container_truck', False),
    ('tata_709_5t',          'Tata 709',              10,  5.00, None, 42,  4500, 1000,  700,  6500,  7800, 1300, 20.00, 'Industrial',            None,              False),
    ('eicher_pro_2095_6t',   'Eicher Pro 2095',       11,  6.00, None, 45,  5182, 1045,  836,  7409,  8800, 1391, 18.77, 'Warehouse',             'container_truck', False),
    ('truck_17ft_7t',        '17 Ft Truck',           12,  7.00, None, 48,  6000, 1100, 1000,  8500, 10000, 1500, 17.65, 'Construction',          'container_truck', False),
    ('bharatbenz_1015_8t',   'BharatBenz 1015',       13,  8.00, None, 52,  6655, 1155, 1055,  9591, 11200, 1609, 16.78, 'Cement',                'container_truck', False),
    ('truck_19ft_9t',        '19 Ft Truck',           14,  9.00, None, 54,  7200, 1200, 1100, 10500, 12200, 1700, 16.19, 'Heavy Cargo',           'container_truck', False),
    ('truck_22ft_10t',       '22 Ft Truck',           15, 10.00, None, 60,  8000, 1200, 1300, 12000, 14000, 2000, 16.67, 'Intercity',             'container_truck', False),
    ('wheeler_6_16t',        '6 Wheeler',             16, 16.00, None, 72, 11500, 1300, 1700, 16500, 19500, 3000, 18.18, 'Bulk Transport',        None,              False),
    ('wheeler_8_18t',        '8 Wheeler',             17, 18.00, None, 78, 13000, 1400, 1850, 18250, 21500, 3250, 17.81, 'Steel',                 None,              False),
    ('wheeler_10_20t',       '10 Wheeler',            18, 20.00, None, 85, 14500, 1500, 2000, 20000, 23500, 3500, 17.50, 'Cement',                None,              False),
    ('wheeler_12_25t',       '12 Wheeler',            19, 25.00, None, 95, 17043, 1617, 2391, 23913, 28000, 4087, 17.09, 'Heavy Industrial',      None,              False),
    ('trailer_32t',          'Trailer (32T)',         20, 32.00, None, 105, 21000, 1800, 3000, 30000, 35000, 5000, 16.67, 'Containers',           'trailer',         False),
    ('trailer_40t',          'Trailer (40T)',         21, 40.00, None, 120, 25000, 2000, 4000, 36000, 42000, 6000, 16.67, 'Long Haul',            'trailer',         False),
    ('heavy_trailer_50t',    'Heavy Trailer',         22, 50.00, None, 140, 31000, 2200, 5000, 45000, 52000, 7000, 15.56, 'ODC Cargo',            'trailer',         False),
    # Quote-on-request: the master lists payload as a range and both rates as "Custom".
    ('hydraulic_crane',      'Hydraulic Crane',       23, None, '20-100T', 0, 0, 0, 0, 0, 0, 0, 0, 'Lifting',               'crane',   True),
    ('dumper_truck',         'Dumper Truck',          24, None, '10-25T',  0, 0, 0, 0, 0, 0, 0, 0, 'Mining & Construction', 'tipper',  True),
    ('transit_mixer',        'Transit Mixer',         25, None, '6-10 m3', 0, 0, 0, 0, 0, 0, 0, 0, 'Concrete Transport',    'other',   True),
]

NEW_CODES = [
    'mahindra_jeeto_0_7t', 'al_dost_1_25t', 'tata_intra_v30_1_3t', 'bolero_pickup_1_5t',
    'tata_yodha_2t', 'eicher_pro_2049_3_5t', 'eicher_pro_2095_6t', 'bharatbenz_1015_8t',
    'wheeler_8_18t', 'wheeler_12_25t', 'hydraulic_crane', 'dumper_truck', 'transit_mixer',
]


def seed(apps, schema_editor):
    Default = apps.get_model('vehicles', 'CategoryPricingDefault')
    for (code, label, order, payload, payload_label, km, fuel, driver, maint,
         owner, customer, profit, commission, best_use, category, is_custom) in MASTER:
        Default.objects.update_or_create(
            code=code,
            defaults={
                'label': label,
                'display_order': order,
                'payload_tons': payload,
                'payload_label': payload_label,
                'rate_per_km': km,
                'fuel_cost_per_day': fuel,
                'driver_bata_per_day': driver,
                'maintenance_per_day': maint,
                'owner_cost_per_day': owner,
                'suggested_customer_rate_per_day': customer,
                'suggested_profit_per_day': profit,
                'default_commission_percentage': commission,
                'best_use': best_use,
                'vehicle_category': category,
                'is_custom': is_custom,
                'fuel_type': 'diesel',
            },
        )


def unseed(apps, schema_editor):
    Default = apps.get_model('vehicles', 'CategoryPricingDefault')
    Default.objects.filter(code__in=NEW_CODES).delete()


class Migration(migrations.Migration):

    dependencies = [
        ('vehicles', '0005_categorypricingdefault_is_custom_and_more'),
    ]

    operations = [
        migrations.RunPython(seed, unseed),
    ]
