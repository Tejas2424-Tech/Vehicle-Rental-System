from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import User, CustomerProfile, FleetOwnerProfile, BusinessProfile, UserRole


@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    if not created:
        return
    if instance.role == UserRole.CUSTOMER:
        CustomerProfile.objects.get_or_create(user=instance)
    elif instance.role == UserRole.FLEET_OWNER:
        FleetOwnerProfile.objects.get_or_create(user=instance)
    elif instance.role == UserRole.BUSINESS:
        BusinessProfile.objects.get_or_create(user=instance)
