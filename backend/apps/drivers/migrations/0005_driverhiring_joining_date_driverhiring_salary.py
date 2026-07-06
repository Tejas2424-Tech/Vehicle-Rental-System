from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("drivers", "0004_driver_availability_status_driver_vehicle_types_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="driverhiring",
            name="salary",
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True),
        ),
        migrations.AddField(
            model_name="driverhiring",
            name="joining_date",
            field=models.DateField(blank=True, null=True),
        ),
    ]
