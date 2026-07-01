import uuid
from django.db import models
from django.utils.translation import gettext_lazy as _


class AIRecommendation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey('users.User', on_delete=models.SET_NULL, null=True, blank=True)
    session_id = models.CharField(max_length=100, null=True, blank=True)

    # Inputs
    cargo_weight = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    distance_km = models.PositiveIntegerField(null=True, blank=True)
    budget = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    pickup_city = models.CharField(max_length=100, null=True, blank=True)
    cargo_type = models.CharField(max_length=100, null=True, blank=True)
    special_requirements = models.TextField(null=True, blank=True)

    # Output
    recommended_vehicles = models.JSONField(default=list)
    reasoning = models.TextField(null=True, blank=True)
    confidence_score = models.DecimalField(max_digits=5, decimal_places=4, null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ai_recommendations'
        ordering = ['-created_at']


class DynamicPricingSuggestion(models.Model):
    vehicle = models.ForeignKey('vehicles.Vehicle', on_delete=models.CASCADE, related_name='pricing_suggestions')
    suggested_price_per_day = models.DecimalField(max_digits=10, decimal_places=2)
    current_price_per_day = models.DecimalField(max_digits=10, decimal_places=2)
    demand_score = models.DecimalField(max_digits=5, decimal_places=4, null=True, blank=True)
    utilization_rate = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    factors = models.JSONField(default=dict, blank=True)
    is_applied = models.BooleanField(default=False)
    applied_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'dynamic_pricing_suggestions'
        ordering = ['-created_at']


class MaintenancePrediction(models.Model):
    class Severity(models.TextChoices):
        LOW = 'low', _('Low')
        MEDIUM = 'medium', _('Medium')
        HIGH = 'high', _('High')
        CRITICAL = 'critical', _('Critical')

    vehicle = models.ForeignKey('vehicles.Vehicle', on_delete=models.CASCADE, related_name='maintenance_predictions')
    predicted_service_date = models.DateField()
    predicted_service_km = models.PositiveIntegerField(null=True, blank=True)
    severity = models.CharField(max_length=10, choices=Severity.choices, default=Severity.LOW)
    issue_type = models.CharField(max_length=100)
    description = models.TextField()
    estimated_cost = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    confidence_score = models.DecimalField(max_digits=5, decimal_places=4, null=True, blank=True)
    is_resolved = models.BooleanField(default=False)
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'maintenance_predictions'
        ordering = ['predicted_service_date']


class ChatSession(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey('users.User', on_delete=models.SET_NULL, null=True, blank=True)
    session_key = models.CharField(max_length=100, unique=True)
    is_active = models.BooleanField(default=True)
    context = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'chat_sessions'


class ChatMessage(models.Model):
    class Role(models.TextChoices):
        USER = 'user', _('User')
        ASSISTANT = 'assistant', _('Assistant')
        SYSTEM = 'system', _('System')

    session = models.ForeignKey(ChatSession, on_delete=models.CASCADE, related_name='messages')
    role = models.CharField(max_length=10, choices=Role.choices)
    content = models.TextField()
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'chat_messages'
        ordering = ['created_at']
