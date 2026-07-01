from django.contrib import admin
from .models import Booking, BookingTimeline, BookingDocument


class BookingTimelineInline(admin.TabularInline):
    model = BookingTimeline
    extra = 0
    readonly_fields = ('created_at',)


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ('booking_number', 'customer', 'vehicle', 'status', 'pickup_date', 'return_date', 'total_amount', 'created_at')
    list_filter = ('status', 'payment_status', 'pickup_date')
    search_fields = ('booking_number', 'customer__email', 'vehicle__name', 'pickup_address')
    ordering = ('-created_at',)
    readonly_fields = ('id', 'booking_number', 'total_days', 'created_at', 'updated_at')
    raw_id_fields = ('customer', 'vehicle', 'driver')
    inlines = [BookingTimelineInline]
    date_hierarchy = 'pickup_date'


@admin.register(BookingTimeline)
class BookingTimelineAdmin(admin.ModelAdmin):
    list_display = ('booking', 'status', 'created_by', 'created_at')
    list_filter = ('status',)
    raw_id_fields = ('booking', 'created_by')
    readonly_fields = ('created_at',)
