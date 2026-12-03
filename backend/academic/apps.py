import os
from django.apps import AppConfig
from django.conf import settings


class AcademicConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "academic"

    def ready(self):
        if settings.DEBUG:
            if os.environ.get("RUN_MAIN") == "true":
                from .scheduler_jobs import khoi_dong_scheduler
                khoi_dong_scheduler()
        else:
            from .scheduler_jobs import khoi_dong_scheduler
            khoi_dong_scheduler()