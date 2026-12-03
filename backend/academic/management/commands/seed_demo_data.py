"""Tạo dữ liệu demo idempotent cho kiểm thử luồng đăng ký và CP-SAT.

Chỉ nên chạy trên môi trường phát triển/demo. Lệnh không xóa dữ liệu hiện có.
"""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from academic.models import (
    CanBoDaoTao,
    DangKy,
    GiangVien,
    HocKy,
    LichSuHocTap,
    LopHocPhan,
    MonHoc,
    PhongHoc,
    SinhVien,
)


MON_HOC_DEMO = [
    ("DEMO-CS101", "Lập trình căn bản (DEMO)", 3),
    ("DEMO-CS102", "Cấu trúc dữ liệu (DEMO)", 3),
    ("DEMO-CS201", "Cơ sở dữ liệu (DEMO)", 3),
    ("DEMO-CS202", "Mạng máy tính (DEMO)", 3),
    ("DEMO-CS203", "Lập trình Web (DEMO)", 3),
    ("DEMO-CS204", "Công nghệ phần mềm (DEMO)", 3),
    ("DEMO-MATH101", "Toán rời rạc (DEMO)", 3),
    ("DEMO-AI201", "Nhập môn trí tuệ nhân tạo (DEMO)", 3),
    ("DEMO-ENG201", "Tiếng Anh chuyên ngành (DEMO)", 2),
    ("DEMO-STAT201", "Xác suất thống kê (DEMO)", 3),
]

# Mỗi môn có ít nhất hai lựa chọn để thấy rõ thuật toán chọn lớp tránh trùng ca.
# Phần tử: (mã môn, mã lớp, thứ, ca, bị hủy, lớp kiểm thử đầy).
LOP_HOC_DEMO = [
    ("DEMO-CS101", "DEMO-CS101-01", 2, 1, False, False),
    ("DEMO-CS101", "DEMO-CS101-02", 3, 3, False, False),
    ("DEMO-CS102", "DEMO-CS102-01", 2, 1, False, False),
    ("DEMO-CS102", "DEMO-CS102-02", 4, 2, False, False),
    ("DEMO-CS201", "DEMO-CS201-01", 2, 2, False, False),
    ("DEMO-CS201", "DEMO-CS201-02", 4, 3, False, False),
    ("DEMO-CS202", "DEMO-CS202-01", 3, 1, False, False),
    ("DEMO-CS202", "DEMO-CS202-02", 5, 2, True, False),  # lớp đã hủy để test trạng thái
    ("DEMO-CS203", "DEMO-CS203-01", 4, 1, False, False),
    ("DEMO-CS203", "DEMO-CS203-02", 6, 3, False, False),
    ("DEMO-CS204", "DEMO-CS204-01", 3, 2, False, False),
    ("DEMO-CS204", "DEMO-CS204-02", 5, 1, False, True),   # cố ý đầy để test bộ lọc
    ("DEMO-MATH101", "DEMO-MATH101-01", 2, 2, False, False),
    ("DEMO-MATH101", "DEMO-MATH101-02", 6, 2, False, False),
    ("DEMO-AI201", "DEMO-AI201-01", 3, 3, False, False),
    ("DEMO-AI201", "DEMO-AI201-02", 5, 3, False, False),
    ("DEMO-ENG201", "DEMO-ENG201-01", 7, 1, False, False),
    ("DEMO-ENG201", "DEMO-ENG201-02", 8, 2, False, False),
    ("DEMO-STAT201", "DEMO-STAT201-01", 2, 3, False, False),
    ("DEMO-STAT201", "DEMO-STAT201-02", 6, 1, False, False),
]


class Command(BaseCommand):
    help = "Tạo dữ liệu demo không phá hủy dữ liệu hiện có để kiểm thử CP-SAT và giao diện."

    def add_arguments(self, parser):
        parser.add_argument(
            "--password",
            default="Demo2026!",
            help="Mật khẩu đặt cho tài khoản demo mới tạo (mặc định: Demo2026!). Không reset mật khẩu tài khoản đã tồn tại.",
        )
        parser.add_argument(
            "--term-id",
            type=int,
            default=None,
            help="ID học kỳ đang mở để gắn các lớp demo vào. Nếu bỏ trống, dùng học kỳ đang mở đầu tiên.",
        )
        parser.add_argument(
            "--reset-demo-passwords",
            action="store_true",
            help="Đặt lại mật khẩu của riêng các tài khoản demo về giá trị --password.",
        )

    def handle(self, *args, **options):
        if not options["password"]:
            raise CommandError("Mật khẩu cho tài khoản demo không được để trống.")

        with transaction.atomic():
            hoc_ky = self._lay_hoc_ky(options.get("term_id"))
            users_moi = []
            reset_passwords = options["reset_demo_passwords"]
            user_sv, dat_lai = self._lay_user("demo_sinhvien", "Sinh viên Demo", options["password"], reset_passwords)
            if dat_lai:
                users_moi.append("demo_sinhvien")
            user_sv2, dat_lai = self._lay_user("demo_sinhvien2", "Sinh viên Demo 2", options["password"], reset_passwords)
            if dat_lai:
                users_moi.append("demo_sinhvien2")
            user_cb, dat_lai = self._lay_user("demo_canbo", "Cán bộ Demo", options["password"], reset_passwords)
            if dat_lai:
                users_moi.append("demo_canbo")

            sv, _ = SinhVien.objects.get_or_create(
                user=user_sv,
                defaults={"mssv": "DEMO2026-01", "ho_ten": "Nguyễn An Demo"},
            )
            sv2, _ = SinhVien.objects.get_or_create(
                user=user_sv2,
                defaults={"mssv": "DEMO2026-02", "ho_ten": "Trần Bình Demo"},
            )
            CanBoDaoTao.objects.get_or_create(
                user=user_cb,
                defaults={"ma_cb": "DEMO-CB-01", "ho_ten": "Cán bộ Đào tạo Demo"},
            )

            mon_theo_ma = {}
            for ma_mon, ten_mon, tin_chi in MON_HOC_DEMO:
                mon, _ = MonHoc.objects.update_or_create(
                    ma_mon=ma_mon,
                    defaults={"ten_mon": ten_mon, "so_tin_chi": tin_chi},
                )
                mon_theo_ma[ma_mon] = mon

            lop_theo_ma = {}
            for index, row in enumerate(LOP_HOC_DEMO, start=1):
                ma_mon, ma_lop, thu, ca, da_huy, lop_day = row
                giang_vien, _ = GiangVien.objects.update_or_create(
                    ma_gv=f"DGV-{index:03d}",
                    defaults={"ho_ten": f"Giảng viên Demo {index:02d}"},
                )
                phong, _ = PhongHoc.objects.update_or_create(
                    ma_phong=f"D-PH-{index:03d}",
                    defaults={"suc_chua": 1 if lop_day else 40},
                )
                lop, _ = LopHocPhan.objects.update_or_create(
                    ma_lop=ma_lop,
                    defaults={
                        "hoc_ky": hoc_ky,
                        "mon_hoc": mon_theo_ma[ma_mon],
                        "giang_vien": giang_vien,
                        "phong_hoc": phong,
                        "thu": thu,
                        "ca": ca,
                        "si_so_toi_da": 1 if lop_day else 40,
                        "si_so_toi_thieu": 0,
                        "da_huy": da_huy,
                    },
                )
                lop_theo_ma[ma_lop] = lop

            # Trạng thái học tập mẫu cho tài khoản đầu tiên: có môn đã đạt và môn đã rớt.
            for ma_mon, da_dat, ghi_chu in [
                ("DEMO-CS101", True, "Dữ liệu demo: đã đạt môn học."),
                ("DEMO-MATH101", True, "Dữ liệu demo: đã đạt."),
                ("DEMO-CS202", False, "Dữ liệu demo: đã học nhưng chưa đạt, có thể kiểm thử học lại."),
            ]:
                LichSuHocTap.objects.update_or_create(
                    sinh_vien=sv,
                    mon_hoc=mon_theo_ma[ma_mon],
                    nguon="nhap_truc_tiep",
                    lop_hoc_phan__isnull=True,
                    defaults={
                        "lop_hoc_phan": None,
                        "hoc_ky": None,
                        "da_dat": da_dat,
                        "nguon": "nhap_truc_tiep",
                        "ghi_chu": ghi_chu,
                    },
                )

            # Một đăng ký duy nhất lấp đầy lớp có sức chứa 1, cho phép test lớp đầy.
            lop_day = lop_theo_ma["DEMO-CS204-02"]
            DangKy.objects.get_or_create(
                sinh_vien=sv2,
                lop_hoc_phan=lop_day,
                defaults={"da_dat": None, "loai": "hoc_moi"},
            )

        self.stdout.write(self.style.SUCCESS("Đã tạo/cập nhật bộ dữ liệu demo thành công."))
        self.stdout.write(f"Học kỳ: {hoc_ky} (ID={hoc_ky.id})")
        self.stdout.write(f"Môn demo: {len(MON_HOC_DEMO)} | Lớp demo: {len(LOP_HOC_DEMO)}")
        self.stdout.write("Tài khoản demo:")
        self.stdout.write("  Sinh viên có lịch sử đạt/rớt: demo_sinhvien")
        self.stdout.write("  Sinh viên có đăng ký mẫu: demo_sinhvien2")
        self.stdout.write("  Cán bộ đào tạo: demo_canbo")
        if users_moi:
            self.stdout.write(self.style.WARNING(
                f"Mật khẩu đã được đặt cho {', '.join(users_moi)}: {options['password']} "
                "(chỉ dùng trên môi trường demo/local)."
            ))
        self.stdout.write("Lệnh không xóa dữ liệu cũ; chỉ cập nhật bản ghi có mã DEMO.")

    def _lay_user(self, username, ten, password, reset_password=False):
        User = get_user_model()
        user = User.objects.filter(username=username).first()
        if user:
            if reset_password:
                user.set_password(password)
                user.save(update_fields=["password"])
                return user, True
            return user, False
        user = User(username=username, first_name=ten)
        user.set_password(password)
        user.save()
        return user, True

    def _lay_hoc_ky(self, term_id=None):
        if term_id is not None:
            try:
                hoc_ky = HocKy.objects.get(pk=term_id)
            except HocKy.DoesNotExist as exc:
                raise CommandError(f"Không tìm thấy học kỳ ID={term_id}.") from exc
            now = timezone.now()
            if not hoc_ky.dang_mo_dang_ky:
                raise CommandError(f"Học kỳ {hoc_ky} chưa mở đăng ký; hãy mở kỳ hoặc chọn --term-id khác.")
            if hoc_ky.gio_mo_dang_ky and hoc_ky.gio_mo_dang_ky > now:
                raise CommandError(f"Học kỳ {hoc_ky} chưa đến giờ mở đăng ký; hãy chọn học kỳ đang mở khác.")
            if hoc_ky.gio_dong_dang_ky and hoc_ky.gio_dong_dang_ky <= now:
                raise CommandError(f"Học kỳ {hoc_ky} đã quá giờ đóng đăng ký; hãy chọn học kỳ đang mở khác.")
            return hoc_ky

        # Chỉ chọn kỳ đang mở theo cả cờ trạng thái lẫn mốc giờ; không gắn dữ liệu demo
        # vào kỳ có cờ mở nhưng giờ bắt đầu còn ở tương lai hoặc đã quá giờ đóng.
        # Dùng thứ tự mặc định của HocKy để lớp demo nằm trong kỳ mà API chọn.
        now = timezone.now()
        hoc_ky = HocKy.objects.filter(dang_mo_dang_ky=True).filter(
            Q(gio_mo_dang_ky__isnull=True) | Q(gio_mo_dang_ky__lte=now),
            Q(gio_dong_dang_ky__isnull=True) | Q(gio_dong_dang_ky__gt=now),
        ).order_by("-nam_hoc", "loai", "id").first()
        if hoc_ky:
            count = HocKy.objects.filter(dang_mo_dang_ky=True).count()
            if count > 1:
                self.stdout.write(self.style.WARNING(
                    f"Có {count} học kỳ đang mở; dữ liệu demo sẽ gắn vào học kỳ ID={hoc_ky.id}. "
                    "Có thể chỉ định --term-id để chọn rõ ràng."
                ))
            return hoc_ky

        hoc_ky, _ = HocKy.objects.get_or_create(
            loai=1,
            nam_hoc="DEMO-2026",
            defaults={
                "ngay_bat_dau": now.date(),
                "ngay_ket_thuc": (now + timedelta(days=120)).date(),
                "dang_mo_dang_ky": True,
                "tin_chi_toi_da": 24,
                "cho_phep_cai_thien": True,
                "gio_mo_dang_ky": now - timedelta(days=1),
                "gio_dong_dang_ky": now + timedelta(days=45),
                "da_xu_ly_dong": False,
            },
        )
        if (
            not hoc_ky.dang_mo_dang_ky
            or (hoc_ky.gio_dong_dang_ky and hoc_ky.gio_dong_dang_ky <= now)
        ):
            hoc_ky.dang_mo_dang_ky = True
            hoc_ky.gio_mo_dang_ky = now - timedelta(days=1)
            hoc_ky.gio_dong_dang_ky = now + timedelta(days=45)
            hoc_ky.da_xu_ly_dong = False
            if not hoc_ky.ngay_bat_dau:
                hoc_ky.ngay_bat_dau = now.date()
            if not hoc_ky.ngay_ket_thuc:
                hoc_ky.ngay_ket_thuc = (now + timedelta(days=120)).date()
            hoc_ky.save(update_fields=[
                "dang_mo_dang_ky", "gio_mo_dang_ky", "gio_dong_dang_ky", "da_xu_ly_dong",
                "ngay_bat_dau", "ngay_ket_thuc",
            ])
        return hoc_ky
