from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from apps.core.mixins import SuccessResponseMixin
from apps.users.permissions import IsFleetOwner
from .models import Fleet
from .serializers import FleetSerializer


class FleetListCreateView(SuccessResponseMixin, generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]
    serializer_class = FleetSerializer

    def get_queryset(self):
        return Fleet.objects.filter(owner=self.request.user)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        fleet = serializer.save(owner=request.user)
        return self.created_response(FleetSerializer(fleet).data, 'Fleet created.')

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        return self.success_response(FleetSerializer(queryset, many=True).data)


class FleetDetailView(SuccessResponseMixin, generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsFleetOwner]
    serializer_class = FleetSerializer

    def get_queryset(self):
        return Fleet.objects.filter(owner=self.request.user)

    def retrieve(self, request, *args, **kwargs):
        return self.success_response(FleetSerializer(self.get_object()).data)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        fleet = serializer.save()
        return self.success_response(FleetSerializer(fleet).data, 'Fleet updated.')

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.is_active = False
        instance.save(update_fields=['is_active'])
        return self.deleted_response('Fleet deactivated.')
