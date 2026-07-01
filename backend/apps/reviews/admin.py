from django.contrib import admin
from .models import Review


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ('reviewer', 'review_type', 'overall_rating', 'is_published', 'created_at')
    list_filter = ('review_type', 'overall_rating', 'is_published')
    search_fields = ('reviewer__email', 'title', 'comment')
    readonly_fields = ('id',)
    raw_id_fields = ('reviewer', 'booking', 'vehicle', 'driver', 'owner')
