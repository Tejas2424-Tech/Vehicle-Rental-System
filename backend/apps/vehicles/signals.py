from django.db.models.signals import post_save
from django.dispatch import receiver
from apps.bookings.models import Booking


@receiver(post_save, sender=Booking)
def update_vehicle_stats(sender, instance, created, **kwargs):
    if instance.status == 'completed':
        vehicle = instance.vehicle
        vehicle.total_bookings = Booking.objects.filter(vehicle=vehicle, status='completed').count()
        vehicle.total_earnings = sum(
            b.total_amount for b in Booking.objects.filter(vehicle=vehicle, status='completed')
        )
        vehicle.save(update_fields=['total_bookings', 'total_earnings'])
