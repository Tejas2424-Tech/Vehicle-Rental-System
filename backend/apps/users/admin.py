from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, CustomerProfile, FleetOwnerProfile, BusinessProfile, BusinessEmployee


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('email', 'first_name', 'last_name', 'role', 'is_active', 'is_verified', 'date_joined')
    list_filter = ('role', 'is_active', 'is_verified')
    search_fields = ('email', 'first_name', 'last_name')
    ordering = ('-date_joined',)
    readonly_fields = ('id', 'date_joined', 'last_login')
    fieldsets = (
        (None, {'fields': ('id', 'email', 'password')}),
        ('Personal', {'fields': ('first_name', 'last_name', 'avatar', 'google_avatar')}),
        ('Role & Status', {'fields': ('role', 'is_active', 'is_verified', 'is_staff', 'is_superuser')}),
        ('Integrations', {'fields': ('google_id', 'fcm_token')}),
        ('Timestamps', {'fields': ('date_joined', 'last_login')}),
    )
    add_fieldsets = (
        (None, {'classes': ('wide',), 'fields': ('email', 'first_name', 'last_name', 'role', 'password1', 'password2')}),
    )


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'city')
    search_fields = ('user__email', 'user__first_name')
    raw_id_fields = ('user',)


@admin.register(FleetOwnerProfile)
class FleetOwnerProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'company_name', 'verification_status')
    list_filter = ('verification_status',)
    search_fields = ('user__email', 'company_name')
    raw_id_fields = ('user',)
    actions = ['approve_owners', 'reject_owners']

    def approve_owners(self, request, queryset):
        queryset.update(verification_status='approved')
    approve_owners.short_description = 'Approve selected fleet owners'

    def reject_owners(self, request, queryset):
        queryset.update(verification_status='rejected')
    reject_owners.short_description = 'Reject selected fleet owners'


@admin.register(BusinessProfile)
class BusinessProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'company_name')
    search_fields = ('user__email', 'company_name')
    raw_id_fields = ('user',)


@admin.register(BusinessEmployee)
class BusinessEmployeeAdmin(admin.ModelAdmin):
    list_display = ('user', 'business')
    raw_id_fields = ('user', 'business')
