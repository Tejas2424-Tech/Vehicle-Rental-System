import os
from celery import Celery
from celery.schedules import crontab

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.development')

app = Celery('fleetora')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()

app.conf.beat_schedule = {
    'send-booking-reminders': {
        'task': 'apps.notifications.tasks.send_booking_reminders',
        'schedule': crontab(hour='*/2'),
    },
    'update-vehicle-availability': {
        'task': 'apps.vehicles.tasks.update_availability_status',
        'schedule': crontab(minute='*/30'),
    },
    'generate-daily-analytics': {
        'task': 'apps.analytics.tasks.generate_daily_report',
        'schedule': crontab(hour=0, minute=30),
    },
    'process-pending-payouts': {
        'task': 'apps.payments.tasks.process_pending_payouts',
        'schedule': crontab(hour=10, minute=0),
    },
    'predict-maintenance-schedule': {
        'task': 'apps.ai_engine.tasks.run_maintenance_prediction',
        'schedule': crontab(hour=2, minute=0, day_of_week=1),
    },
}
