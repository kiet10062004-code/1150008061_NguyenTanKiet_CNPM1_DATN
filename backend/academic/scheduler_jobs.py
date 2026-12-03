from apscheduler.schedulers.background import BackgroundScheduler

_scheduler_da_khoi_dong = False


def khoi_dong_scheduler():
    global _scheduler_da_khoi_dong
    if _scheduler_da_khoi_dong:
        return

    from .views import xu_ly_hoc_ky_qua_han  # import trễ để tránh vòng lặp import

    scheduler = BackgroundScheduler()
    scheduler.add_job(xu_ly_hoc_ky_qua_han, "interval", seconds=60, id="kiem_tra_hoc_ky_het_han")
    scheduler.start()

    _scheduler_da_khoi_dong = True
    print("[Scheduler] Đã khởi động tiến trình nền kiểm tra học kỳ hết hạn (mỗi 60 giây).")