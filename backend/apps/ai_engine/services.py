"""
AI Engine service layer.
Designed for plug-in integration with Gemini / OpenAI / Qwen models.
Currently uses rule-based + ML heuristics; swap `_call_llm` for live API calls.
"""
import logging
from decimal import Decimal

logger = logging.getLogger(__name__)


class VehicleRecommendationService:
    def recommend(self, cargo_weight=None, distance_km=None, budget=None,
                  pickup_city=None, cargo_type=None):
        from apps.vehicles.models import Vehicle, VehicleStatus, VehicleCategory
        qs = Vehicle.objects.filter(
            status=VehicleStatus.AVAILABLE, is_verified=True
        ).select_related('owner').prefetch_related('images')

        if pickup_city:
            qs = qs.filter(location_city__icontains=pickup_city)

        # Weight-based category mapping
        if cargo_weight:
            weight = float(cargo_weight)
            if weight <= 0.5:
                qs = qs.filter(category__in=[
                    VehicleCategory.TATA_ACE, VehicleCategory.MINI_TRUCK, VehicleCategory.PICKUP_TRUCK
                ])
            elif weight <= 2:
                qs = qs.filter(category__in=[
                    VehicleCategory.MINI_TRUCK, VehicleCategory.PICKUP_TRUCK
                ])
            elif weight <= 8:
                qs = qs.filter(category__in=[
                    VehicleCategory.CONTAINER_TRUCK, VehicleCategory.FLATBED
                ])
            elif weight <= 20:
                qs = qs.filter(category__in=[
                    VehicleCategory.CONTAINER_TRUCK, VehicleCategory.TRAILER
                ])
            else:
                qs = qs.filter(category__in=[
                    VehicleCategory.TRAILER, VehicleCategory.FLATBED
                ])

        if budget and distance_km:
            days = max(1, int(distance_km / 400))
            daily_budget = float(budget) / days
            qs = qs.filter(price_per_day__lte=daily_budget * 1.2)

        vehicles = qs.order_by('-rating', '-total_bookings')[:5]
        from apps.vehicles.serializers import VehicleListSerializer
        serialized = VehicleListSerializer(vehicles, many=True).data

        reasoning = self._build_reasoning(cargo_weight, distance_km, budget, len(vehicles))
        return {
            'recommendations': serialized,
            'reasoning': reasoning,
            'confidence_score': min(0.9, 0.5 + (len(vehicles) * 0.1)),
        }

    def _build_reasoning(self, weight, distance, budget, count):
        parts = []
        if weight:
            parts.append(f'cargo weight {weight}T')
        if distance:
            parts.append(f'distance {distance}km')
        if budget:
            parts.append(f'budget ₹{budget}')
        return f'Found {count} vehicles matching: {", ".join(parts) or "your requirements"}.'


class DynamicPricingService:
    def suggest_price(self, vehicle_id):
        from apps.vehicles.models import Vehicle
        from apps.bookings.models import Booking, BookingStatus
        from django.utils import timezone
        from datetime import timedelta
        import statistics

        try:
            vehicle = Vehicle.objects.get(pk=vehicle_id)
        except Vehicle.DoesNotExist:
            return None

        # Demand: bookings last 30 days
        thirty_days_ago = timezone.now() - timedelta(days=30)
        recent_bookings = Booking.objects.filter(
            vehicle=vehicle,
            created_at__gte=thirty_days_ago,
            status=BookingStatus.COMPLETED,
        ).count()

        # Utilization
        total_days_booked = Booking.objects.filter(
            vehicle=vehicle,
            status=BookingStatus.COMPLETED,
            created_at__gte=thirty_days_ago,
        ).aggregate(total=__import__('django.db.models', fromlist=['Sum']).Sum('total_days'))['total'] or 0
        utilization = min(1.0, total_days_booked / 30)

        # Price adjustment
        current_price = float(vehicle.price_per_day)
        multiplier = 1.0
        if utilization > 0.8:
            multiplier = 1.15
        elif utilization > 0.6:
            multiplier = 1.08
        elif utilization < 0.2:
            multiplier = 0.92

        suggested = round(current_price * multiplier, 2)
        return {
            'current_price': current_price,
            'suggested_price': suggested,
            'demand_score': round(utilization, 2),
            'utilization_rate': round(utilization * 100, 1),
            'factors': {
                'recent_bookings': recent_bookings,
                'utilization_pct': round(utilization * 100, 1),
                'multiplier': multiplier,
            },
        }


class MaintenancePredictionService:
    def predict(self, vehicle_id):
        from apps.vehicles.models import Vehicle
        from django.utils import timezone
        from datetime import timedelta

        try:
            vehicle = Vehicle.objects.get(pk=vehicle_id)
        except Vehicle.DoesNotExist:
            return None

        predictions = []
        today = timezone.now().date()

        # Oil change heuristic
        if vehicle.last_service_date:
            days_since_service = (today - vehicle.last_service_date).days
            km_per_day = vehicle.total_km_run / max(1, days_since_service)
            km_to_service = vehicle.service_interval_km - (km_per_day * days_since_service)
            days_to_service = max(1, int(km_to_service / max(1, km_per_day)))
            predictions.append({
                'issue_type': 'Engine Oil & Filter',
                'predicted_service_date': today + timedelta(days=days_to_service),
                'severity': 'high' if days_to_service <= 7 else 'medium' if days_to_service <= 30 else 'low',
                'estimated_cost': 2500.0,
                'confidence_score': 0.82,
            })

        # Document expiry alerts
        from apps.vehicles.models import VehicleDocument
        expiring_docs = VehicleDocument.objects.filter(
            vehicle=vehicle,
            expiry_date__lte=today + timedelta(days=60),
            expiry_date__gte=today,
        )
        for doc in expiring_docs:
            days_to_expiry = (doc.expiry_date - today).days
            predictions.append({
                'issue_type': f'{doc.document_type.replace("_", " ").title()} Renewal',
                'predicted_service_date': doc.expiry_date,
                'severity': 'critical' if days_to_expiry <= 15 else 'high',
                'estimated_cost': 5000.0,
                'confidence_score': 0.99,
            })

        return predictions


class ChatbotService:
    SYSTEM_PROMPT = """You are Fleeta, Fleetora's AI assistant for India's commercial vehicle rental platform.
    Help users with:
    - Finding the right vehicle
    - Booking assistance
    - Pricing queries
    - Fleet management tips
    - General logistics advice
    Be concise, helpful, and professional. Use INR for currency. Focus on Indian logistics context."""

    def get_response(self, session_id, user_message, history=None):
        """
        Production integration point — replace with Gemini/OpenAI/Qwen API call.
        Currently returns rule-based responses for demo.
        """
        message_lower = user_message.lower()

        if any(word in message_lower for word in ['hello', 'hi', 'hey', 'namaste']):
            return "Namaste! I'm Fleeta, your Fleetora assistant. How can I help you today? I can help you find vehicles, understand pricing, or manage your bookings."

        if 'price' in message_lower or 'cost' in message_lower or 'rate' in message_lower:
            return "Our vehicle rates vary by type: Tata Ace from ₹1,500/day, Mini Trucks ₹2,000-3,500/day, Container Trucks ₹4,000-8,000/day. Use our price calculator on any vehicle page for exact quotes including GST and driver costs."

        if 'book' in message_lower:
            return "To book a vehicle: 1) Search with your pickup city & dates, 2) Select a vehicle, 3) Click 'Book Now', 4) Complete payment via UPI/Card/Net Banking. Your booking number will be shared via email & SMS."

        if 'driver' in message_lower:
            return "All our drivers are background-verified with valid commercial licenses. You can request a driver when booking or use your own. Driver charges are ₹500-800/day depending on vehicle type."

        if 'cancel' in message_lower or 'refund' in message_lower:
            return "You can cancel bookings from your dashboard. Refunds are processed within 5-7 business days to your original payment method. Cancellation charges apply based on timing."

        if 'gps' in message_lower or 'track' in message_lower:
            return "All bookings include real-time GPS tracking. You can track your vehicle from the 'My Bookings' section. You'll receive location updates and ETA in real time."

        return "I can help you with vehicle search, booking, pricing, driver queries, and more. Could you be more specific about what you need? Or type 'help' to see all topics I can assist with."

    def _call_llm(self, messages):
        """
        TODO: Replace with actual LLM API call.
        Example for Gemini:
        import google.generativeai as genai
        genai.configure(api_key=settings.GEMINI_API_KEY)
        model = genai.GenerativeModel('gemini-pro')
        response = model.generate_content(messages)
        return response.text
        """
        pass
