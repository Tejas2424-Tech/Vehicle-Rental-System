from django.urls import path
from .views import (
    VehicleRecommendationView, DynamicPricingView,
    MaintenancePredictionView, ChatbotView, ChatHistoryView,
)

urlpatterns = [
    path('recommend/', VehicleRecommendationView.as_view(), name='ai-recommend'),
    path('pricing/<uuid:vehicle_id>/', DynamicPricingView.as_view(), name='ai-pricing'),
    path('maintenance/<uuid:vehicle_id>/', MaintenancePredictionView.as_view(), name='ai-maintenance'),
    path('chat/', ChatbotView.as_view(), name='ai-chat'),
    path('chat/<str:session_key>/history/', ChatHistoryView.as_view(), name='ai-chat-history'),
]
