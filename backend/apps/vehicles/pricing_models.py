"""Dynamic Fleet Pricing models.

Everything a customer rate is built from lives here, in the database — nothing is
hardcoded. The two platform-wide knobs (GST + Fleetora's commission) that used to be
`settings.GST_RATE` / `settings.PLATFORM_COMMISSION_RATE` constants are now rows in
``PlatformPricingConfig`` so an admin can change them without a redeploy.

Design:
  * ``PlatformPricingConfig`` — singleton platform knobs (GST, platform commission).
  * ``CategoryPricingDefault`` — reference defaults seeded from the transport rate cards;
    used only to pre-fill a fleet owner's form. Never read at booking time.
  * ``VehiclePricing`` — the owner-configurable, per-vehicle pricing sheet: operating
    costs, owner commission, toll/permit buffer, per-km base, and a manual override.
    Its computed customer rate is synced back onto ``Vehicle.price_per_day`` so all the
    existing search / sort / filter code keeps working unchanged.
  * ``DistanceSlab`` — per-vehicle distance/trip-type slabs (Local / Intercity / Long-haul)
    with their own per-km rate and optional commission override.
"""
from decimal import Decimal, ROUND_HALF_UP
from django.db import models
from django.core.validators import MinValueValidator
from django.utils.translation import gettext_lazy as _


TWO_PLACES = Decimal('0.01')


def _money(value):
    return Decimal(value).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


class TripType(models.TextChoices):
    LOCAL = 'local', _('Local')
    INTERCITY = 'intercity', _('Intercity')
    LONG_HAUL = 'long_haul', _('Long Haul')


class CommissionType(models.TextChoices):
    PERCENTAGE = 'percentage', _('Percentage of operating cost')
    FLAT = 'flat', _('Flat amount per day')


class PlatformPricingConfig(models.Model):
    """Singleton platform-wide pricing knobs.

    Replaces the hardcoded ``GST_RATE`` / ``PLATFORM_COMMISSION_RATE`` settings constants.
    Read everywhere via :meth:`get_solo`.
    """
    singleton_id = models.PositiveSmallIntegerField(primary_key=True, default=1, editable=False)
    gst_rate = models.DecimalField(
        max_digits=6, decimal_places=4, default=Decimal('0.18'),
        validators=[MinValueValidator(Decimal('0'))],
        help_text=_('GST as a fraction, e.g. 0.18 for 18%.'),
    )
    platform_commission_rate = models.DecimalField(
        max_digits=6, decimal_places=4, default=Decimal('0.10'),
        validators=[MinValueValidator(Decimal('0'))],
        help_text=_("Fleetora's cut of the rental subtotal, as a fraction."),
    )
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.ForeignKey(
        'users.User', null=True, blank=True, on_delete=models.SET_NULL,
        related_name='+',
    )

    class Meta:
        db_table = 'platform_pricing_config'
        verbose_name = _('Platform Pricing Config')
        verbose_name_plural = _('Platform Pricing Config')

    def __str__(self):
        return f'GST {self.gst_rate} · Platform {self.platform_commission_rate}'

    def save(self, *args, **kwargs):
        self.singleton_id = 1
        super().save(*args, **kwargs)

    @classmethod
    def get_solo(cls):
        """Return the single config row, creating it from settings defaults on first use."""
        from django.conf import settings
        obj, _created = cls.objects.get_or_create(
            singleton_id=1,
            defaults={
                'gst_rate': Decimal(str(settings.GST_RATE)),
                'platform_commission_rate': Decimal(str(settings.PLATFORM_COMMISSION_RATE)),
            },
        )
        return obj


class CategoryPricingDefault(models.Model):
    """Reference defaults derived from the transport rate cards.

    Used only to pre-fill a fleet owner's pricing form ("Load reference defaults").
    Never consulted when calculating a real quote — those come from ``VehiclePricing``.
    """
    code = models.SlugField(max_length=50, unique=True)
    label = models.CharField(max_length=100)
    vehicle_category = models.CharField(
        max_length=30, null=True, blank=True, db_index=True,
        help_text=_('Optional map to a Vehicle.category for auto-suggestion.'),
    )
    payload_tons = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    payload_label = models.CharField(
        max_length=30, null=True, blank=True,
        help_text=_("Display payload when it is a range, e.g. '20-100T' or '6-10 m3'."),
    )
    mileage_kmpl = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    tank_liters = models.PositiveIntegerField(null=True, blank=True)
    fuel_type = models.CharField(max_length=20, default='diesel')

    is_custom = models.BooleanField(
        default=False,
        help_text=_('Quote-on-request: no seeded rate — the owner enters their own numbers.'),
    )

    rate_per_km = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    fuel_cost_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    driver_bata_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    maintenance_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    owner_cost_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    suggested_customer_rate_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    suggested_profit_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    default_commission_percentage = models.DecimalField(max_digits=6, decimal_places=2, default=0)

    best_use = models.CharField(max_length=100, null=True, blank=True)
    display_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = 'category_pricing_defaults'
        ordering = ['display_order', 'payload_tons']
        verbose_name = _('Category Pricing Default')

    def __str__(self):
        return f'{self.label} ({self.code})'


class VehiclePricing(models.Model):
    """Per-vehicle pricing sheet configured by the fleet owner.

    The computed customer rate is written back onto ``Vehicle.price_per_day`` (self-drive)
    and ``Vehicle.driver_cost_per_day`` on every save, so the rest of the app that reads
    those fields (search, listing, existing calculator) keeps working unchanged.
    """
    vehicle = models.OneToOneField(
        'vehicles.Vehicle', on_delete=models.CASCADE, related_name='pricing',
    )

    # --- Operating costs (owner inputs), per day ---
    fuel_cost_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    driver_bata_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    maintenance_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    misc_cost_per_day = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text=_('Insurance, permits amortised, EMI, or any other fixed daily cost.'),
    )

    # --- Distance ---
    base_rate_per_km = models.DecimalField(max_digits=8, decimal_places=2, default=0)

    # --- Owner markup + buffer ---
    commission_type = models.CharField(
        max_length=12, choices=CommissionType.choices, default=CommissionType.PERCENTAGE,
    )
    owner_commission_percentage = models.DecimalField(
        max_digits=6, decimal_places=2, default=0,
        help_text=_("Owner's markup over operating cost, e.g. 15 for 15%."),
    )
    owner_commission_flat = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    toll_permit_buffer_percentage = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    toll_permit_buffer_flat = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # --- Manual override (the "manual edit" option) ---
    is_manual_override = models.BooleanField(default=False)
    manual_customer_rate_per_day = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
    )
    manual_override_reason = models.CharField(max_length=255, blank=True, default='')

    # --- Cached computed values (denormalised; recomputed on save) ---
    computed_operating_cost_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    computed_customer_rate_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    computed_owner_profit_per_day = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'vehicle_pricing'
        verbose_name = _('Vehicle Pricing')

    def __str__(self):
        return f'Pricing for {self.vehicle_id}'

    # --- Derivation (kept here so model + engine agree) ---
    @property
    def operating_cost_per_day(self):
        """Full daily operating cost: fuel + driver + maintenance + misc.

        Driver bata is part of the operating cost so the generated customer rate is
        driver-inclusive, matching the transport rate cards (owner cost = fuel + driver +
        maintenance). The driver is not billed again as a separate line at booking time."""
        return _money(
            self.fuel_cost_per_day + self.driver_bata_per_day
            + self.maintenance_per_day + self.misc_cost_per_day
        )

    def commission_amount(self, operating):
        if self.commission_type == CommissionType.FLAT:
            return _money(self.owner_commission_flat)
        return _money(operating * (self.owner_commission_percentage / Decimal('100')))

    def buffer_amount(self, base):
        pct = _money(base * (self.toll_permit_buffer_percentage / Decimal('100')))
        return _money(pct + self.toll_permit_buffer_flat)

    def compute_customer_rate_per_day(self):
        """The auto-generated self-drive customer rate (or the manual override)."""
        operating = self.operating_cost_per_day
        if self.is_manual_override and self.manual_customer_rate_per_day is not None:
            return _money(self.manual_customer_rate_per_day)
        commission = self.commission_amount(operating)
        buffer = self.buffer_amount(operating + commission)
        return _money(operating + commission + buffer)

    def recompute(self):
        """Refresh the cached computed_* fields from the current inputs."""
        operating = self.operating_cost_per_day
        customer_rate = self.compute_customer_rate_per_day()
        self.computed_operating_cost_per_day = operating
        self.computed_customer_rate_per_day = customer_rate
        self.computed_owner_profit_per_day = _money(customer_rate - operating)

    def sync_to_vehicle(self):
        """Push the computed rate onto the Vehicle so search/listing stay in sync.

        Uses a queryset ``.update()`` to avoid re-triggering Vehicle save signals."""
        from .models import Vehicle
        Vehicle.objects.filter(pk=self.vehicle_id).update(
            price_per_day=self.computed_customer_rate_per_day,
            price_per_km=self.base_rate_per_km,
            driver_cost_per_day=self.driver_bata_per_day,
        )

    def save(self, *args, **kwargs):
        self.recompute()
        super().save(*args, **kwargs)
        self.sync_to_vehicle()


class DistanceSlab(models.Model):
    """A distance band for a vehicle with its own per-km rate and trip-type commission.

    Encodes the rate-card's tiered commissions (Local 10-15% / Intercity 8-12% /
    Long-haul 5-8%). Slabs are matched by ``trip_type`` and the trip distance.
    """
    pricing = models.ForeignKey(
        VehiclePricing, on_delete=models.CASCADE, related_name='distance_slabs',
    )
    trip_type = models.CharField(max_length=12, choices=TripType.choices, default=TripType.LOCAL)
    min_km = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    max_km = models.DecimalField(
        max_digits=8, decimal_places=2, null=True, blank=True,
        help_text=_('Upper bound (exclusive). Leave blank for an open-ended top slab.'),
    )
    rate_per_km = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    commission_percentage = models.DecimalField(
        max_digits=6, decimal_places=2, null=True, blank=True,
        help_text=_('Optional commission % for this slab, overriding the vehicle default.'),
    )

    class Meta:
        db_table = 'vehicle_distance_slabs'
        ordering = ['trip_type', 'min_km']

    def __str__(self):
        top = self.max_km if self.max_km is not None else '∞'
        return f'{self.get_trip_type_display()} {self.min_km}-{top}km @ ₹{self.rate_per_km}/km'

    def matches(self, distance_km):
        if distance_km < self.min_km:
            return False
        if self.max_km is not None and distance_km >= self.max_km:
            return False
        return True
