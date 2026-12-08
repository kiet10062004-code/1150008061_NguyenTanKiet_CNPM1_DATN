from apscheduler.schedulers.background import BackgroundScheduler
from django.db import connection, close_old_connections

_scheduler_da_khoi_dong = False
_scheduler = None

_SCHEDULER_LOCK_ID = 80612026


def xu_ly_hoc_ky_co_khoa():

    close_old_connections()

    if connection.vendor != "postgresql":
        from .views import xu_ly_hoc_ky_qua_han
        xu_ly_hoc_ky_qua_han()
        return

    da_lay_khoa = False

    try:
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT pg_try_advisory_lock(%s)",
                [_SCHEDULER_LOCK_ID],
            )
            da_lay_khoa = cursor.fetchone()[0]

        if not da_lay_khoa:
            return

        from .views import xu_ly_hoc_ky_qua_han
        xu_ly_hoc_ky_qua_han()

    finally:
        if da_lay_khoa and connection.connection is not None:
            try:
                with connection.cursor() as cursor:
                    cursor.execute(
                        "SELECT pg_advisory_unlock(%s)",
                        [_SCHEDULER_LOCK_ID],
                    )
            finally:
                close_old_connections()


def khoi_dong_scheduler():
    global _scheduler_da_khoi_dong, _scheduler

    if _scheduler_da_khoi_dong:
        return

    _scheduler = BackgroundScheduler()
    _scheduler.add_job(
        xu_ly_hoc_ky_co_khoa,
        "interval",
        seconds=60,
        id="kiem_tra_hoc_ky",
        max_instances=1,
        coalesce=True,
        replace_existing=True,
    )
    _scheduler.start()

    _scheduler_da_khoi_dong = True

    print(
        "[Scheduler] Đã khởi động kiểm tra tự động mở/đóng học kỳ "
        "mỗi 60 giây."
    )
