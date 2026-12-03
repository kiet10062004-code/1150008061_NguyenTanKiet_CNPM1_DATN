from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("academic", "0011_prerequisites_and_schedule_plans")]

    operations = [migrations.DeleteModel(name="MonTienQuyet")]
