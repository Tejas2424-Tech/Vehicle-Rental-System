from django.contrib import admin
from .models import Fleet


@admin.register(Fleet)
class FleetAdmin(admin.ModelAdmin):
    list_display = ('name', 'owner', 'city', 'is_active', 'total_bookings', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('name', 'owner__email', 'city')
    readonly_fields = ('id', 'created_at', 'updated_at')
    raw_id_fields = ('owner',)
