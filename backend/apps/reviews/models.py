import uuid
from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from django.utils.translation import gettext_lazy as _


class Review(models.Model):
    class ReviewType(models.TextChoices):
        VEHICLE = 'vehicle', _('Vehicle Review')
        DRIVER = 'driver', _('Driver Review')
        OWNER = 'owner', _('Owner Review')

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    booking = models.ForeignKey('bookings.Booking', on_delete=models.CASCADE, related_name='reviews')
    reviewer = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='given_reviews')
    review_type = models.CharField(max_length=10, choices=ReviewType.choices)

    # Targets
    vehicle = models.ForeignKey(
        'vehicles.Vehicle', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='reviews'
    )
    driver = models.ForeignKey(
        'drivers.Driver', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='reviews'
    )
    owner = models.ForeignKey(
        'users.User', on_delete=models.SET_NULL, null=True, blank=True,
        related_name='received_reviews'
    )

    # Ratings
    overall_rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    cleanliness_rating = models.PositiveSmallIntegerField(
        null=True, blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    punctuality_rating = models.PositiveSmallIntegerField(
        null=True, blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    value_rating = models.PositiveSmallIntegerField(
        null=True, blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    communication_rating = models.PositiveSmallIntegerField(
        null=True, blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )

    title = models.CharField(max_length=255, null=True, blank=True)
    comment = models.TextField()
    images = models.JSONField(default=list, blank=True)

    is_published = models.BooleanField(default=True)
    is_verified_booking = models.BooleanField(default=True)
    helpful_count = models.PositiveIntegerField(default=0)

    owner_response = models.TextField(null=True, blank=True)
    owner_response_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'reviews'
        unique_together = ('booking', 'reviewer', 'review_type')
        indexes = [
            models.Index(fields=['vehicle', 'is_published', '-created_at']),
            models.Index(fields=['driver', 'is_published', '-created_at']),
        ]
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.reviewer.full_name} → {self.overall_rating}★ ({self.review_type})'
