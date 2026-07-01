from django.contrib import admin
from .models import AIRecommendation, DynamicPricingSuggestion, MaintenancePrediction, ChatSession, ChatMessage


@admin.register(AIRecommendation)
class AIRecommendationAdmin(admin.ModelAdmin):
    list_display = ('user', 'confidence_score', 'created_at')
    raw_id_fields = ('user',)
    readonly_fields = ('created_at',)


@admin.register(DynamicPricingSuggestion)
class DynamicPricingSuggestionAdmin(admin.ModelAdmin):
    list_display = ('vehicle', 'suggested_price_per_day', 'current_price_per_day', 'demand_score', 'is_applied', 'created_at')
    list_filter = ('is_applied',)
    raw_id_fields = ('vehicle',)
    readonly_fields = ('created_at',)


@admin.register(MaintenancePrediction)
class MaintenancePredictionAdmin(admin.ModelAdmin):
    list_display = ('vehicle', 'predicted_service_date', 'created_at')
    raw_id_fields = ('vehicle',)
    readonly_fields = ('created_at',)


class ChatMessageInline(admin.TabularInline):
    model = ChatMessage
    extra = 0
    readonly_fields = ('created_at',)


@admin.register(ChatSession)
class ChatSessionAdmin(admin.ModelAdmin):
    list_display = ('user', 'is_active', 'created_at')
    list_filter = ('is_active',)
    raw_id_fields = ('user',)
    inlines = [ChatMessageInline]
