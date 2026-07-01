import uuid
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework import status
from rest_framework.response import Response
from apps.core.mixins import SuccessResponseMixin
from .services import VehicleRecommendationService, DynamicPricingService, MaintenancePredictionService, ChatbotService
from .models import AIRecommendation, DynamicPricingSuggestion, ChatSession, ChatMessage
from apps.users.permissions import IsFleetOwner, IsAdminUser


class VehicleRecommendationView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        service = VehicleRecommendationService()
        result = service.recommend(
            cargo_weight=request.data.get('cargo_weight'),
            distance_km=request.data.get('distance_km'),
            budget=request.data.get('budget'),
            pickup_city=request.data.get('pickup_city'),
            cargo_type=request.data.get('cargo_type'),
        )
        # Log recommendation
        AIRecommendation.objects.create(
            user=request.user if request.user.is_authenticated else None,
            cargo_weight=request.data.get('cargo_weight'),
            distance_km=request.data.get('distance_km'),
            budget=request.data.get('budget'),
            pickup_city=request.data.get('pickup_city'),
            cargo_type=request.data.get('cargo_type'),
            recommended_vehicles=[str(v.get('id', '')) for v in result['recommendations']],
            reasoning=result['reasoning'],
            confidence_score=result['confidence_score'],
        )
        return self.success_response(result)


class DynamicPricingView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def get(self, request, vehicle_id):
        service = DynamicPricingService()
        result = service.suggest_price(vehicle_id)
        if not result:
            return Response(
                {'success': False, 'error': {'message': 'Vehicle not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        return self.success_response(result)

    def post(self, request, vehicle_id):
        from apps.vehicles.models import Vehicle
        try:
            vehicle = Vehicle.objects.get(pk=vehicle_id, owner=request.user)
        except Vehicle.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Vehicle not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        service = DynamicPricingService()
        result = service.suggest_price(vehicle_id)
        if result and request.data.get('apply', False):
            vehicle.price_per_day = result['suggested_price']
            vehicle.save(update_fields=['price_per_day'])
            return self.success_response(result, 'Price updated.')
        return self.success_response(result, 'Suggested price (not applied).')


class MaintenancePredictionView(SuccessResponseMixin, APIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]

    def get(self, request, vehicle_id):
        service = MaintenancePredictionService()
        result = service.predict(vehicle_id)
        if result is None:
            return Response(
                {'success': False, 'error': {'message': 'Vehicle not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        return self.success_response({'predictions': result, 'count': len(result)})


class ChatbotView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        message = request.data.get('message', '').strip()
        session_key = request.data.get('session_key') or str(uuid.uuid4())

        if not message:
            return Response(
                {'success': False, 'error': {'message': 'Message is required.'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        session, _ = ChatSession.objects.get_or_create(
            session_key=session_key,
            defaults={'user': request.user if request.user.is_authenticated else None}
        )

        ChatMessage.objects.create(session=session, role='user', content=message)

        history = list(ChatMessage.objects.filter(session=session).order_by('created_at').values('role', 'content'))
        service = ChatbotService()
        response_text = service.get_response(session_key, message, history)

        ChatMessage.objects.create(session=session, role='assistant', content=response_text)

        return self.success_response({
            'session_key': session_key,
            'response': response_text,
        })


class ChatHistoryView(SuccessResponseMixin, APIView):
    permission_classes = [AllowAny]

    def get(self, request, session_key):
        try:
            session = ChatSession.objects.get(session_key=session_key)
        except ChatSession.DoesNotExist:
            return Response(
                {'success': False, 'error': {'message': 'Session not found.'}},
                status=status.HTTP_404_NOT_FOUND
            )
        messages = ChatMessage.objects.filter(session=session).order_by('created_at').values(
            'role', 'content', 'created_at'
        )
        return self.success_response(list(messages))
