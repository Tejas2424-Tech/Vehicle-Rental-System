from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail
from django.template.loader import render_to_string
import logging

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3)
def send_notification(self, user_id, notification_type, title, message,
                      data=None, booking_id=None):
    try:
        from apps.users.models import User
        from apps.notifications.models import Notification
        from apps.bookings.models import Booking
        from django.utils import timezone

        user = User.objects.get(pk=user_id)
        booking = Booking.objects.get(pk=booking_id) if booking_id else None

        notification = Notification.objects.create(
            user=user,
            notification_type=notification_type,
            title=title,
            message=message,
            data=data or {},
            related_booking=booking,
        )

        # Push via WebSocket
        from channels.layers import get_channel_layer
        from asgiref.sync import async_to_sync
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f'notifications_{user_id}',
            {
                'type': 'notification_message',
                'id': str(notification.id),
                'notification_type': notification_type,
                'title': title,
                'message': message,
                'data': data or {},
                'created_at': timezone.now().isoformat(),
            }
        )

        # FCM Push
        if user.fcm_token:
            send_fcm_push.delay(user.fcm_token, title, message, data or {})

    except Exception as exc:
        logger.error(f'send_notification failed for user {user_id}: {exc}')
        raise self.retry(exc=exc, countdown=60)


@shared_task(bind=True, max_retries=3)
def send_fcm_push(self, fcm_token, title, body, data=None):
    try:
        import firebase_admin
        from firebase_admin import messaging
        if not firebase_admin._apps:
            import json, os
            cred_file = settings.BASE_DIR / 'firebase-credentials.json'
            if os.path.exists(cred_file):
                from firebase_admin import credentials
                cred = credentials.Certificate(str(cred_file))
                firebase_admin.initialize_app(cred)
        message = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            data={k: str(v) for k, v in (data or {}).items()},
            token=fcm_token,
        )
        messaging.send(message)
    except Exception as exc:
        logger.error(f'FCM push failed: {exc}')
        raise self.retry(exc=exc, countdown=30)


@shared_task(bind=True, max_retries=3)
def send_verification_email(self, user_id, token):
    try:
        from apps.users.models import User
        user = User.objects.get(pk=user_id)
        verify_url = f'{settings.FRONTEND_URL}/verify-email?token={token}'
        html_message = render_to_string('emails/verify_email.html', {
            'user': user,
            'verify_url': verify_url,
        })
        send_mail(
            subject='Verify your Fleetora account',
            message=f'Please verify your email: {verify_url}',
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            html_message=html_message,
            fail_silently=False,
        )
    except Exception as exc:
        logger.error(f'Verification email failed for user {user_id}: {exc}')
        raise self.retry(exc=exc, countdown=60)


@shared_task(bind=True, max_retries=3)
def send_password_reset_email(self, user_id, token):
    try:
        from apps.users.models import User
        user = User.objects.get(pk=user_id)
        reset_url = f'{settings.FRONTEND_URL}/reset-password?token={token}'
        html_message = render_to_string('emails/password_reset.html', {
            'user': user,
            'reset_url': reset_url,
        })
        send_mail(
            subject='Reset your Fleetora password',
            message=f'Reset your password: {reset_url}',
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            html_message=html_message,
            fail_silently=False,
        )
    except Exception as exc:
        logger.error(f'Password reset email failed for user {user_id}: {exc}')
        raise self.retry(exc=exc, countdown=60)


@shared_task
def send_booking_reminders():
    from apps.bookings.models import Booking, BookingStatus
    from django.utils import timezone
    from datetime import timedelta
    tomorrow = timezone.now() + timedelta(hours=24)
    upcoming = Booking.objects.filter(
        pickup_date__lte=tomorrow,
        pickup_date__gte=timezone.now(),
        status__in=[BookingStatus.APPROVED, BookingStatus.DRIVER_ASSIGNED],
    ).select_related('customer', 'vehicle')
    for booking in upcoming:
        send_notification.delay(
            user_id=str(booking.customer_id),
            notification_type='general',
            title='Upcoming Booking Reminder',
            message=f'Your booking #{booking.booking_number} starts tomorrow at '
                    f'{booking.pickup_date.strftime("%I:%M %p")}.',
            data={'booking_id': str(booking.id)},
            booking_id=str(booking.id),
        )
