from django.db import models

CA_HOC = [
    (1, "Ca 1 (07:00 - 09:15)"),
    (2, "Ca 2 (09:30 - 11:45)"),
    (3, "Ca 3 (13:00 - 15:15)"),
    (4, "Ca 4 (15:30 - 17:45)"),
]

CA_GIO = {ma: nhan.split("(")[1].rstrip(")") for ma, nhan in CA_HOC}


class HocKy(models.Model):
    LOAI_HOC_KY = [
        (1, "Học kỳ 1"),
        (2, "Học kỳ 2"),
        (3, "Học kỳ Hè"),
    ]
    loai = models.PositiveSmallIntegerField("loại học kỳ", choices=LOAI_HOC_KY)
    nam_hoc = models.CharField("năm học", max_length=20)
    ngay_bat_dau = models.DateField(null=True, blank=True)
    ngay_ket_thuc = models.DateField(null=True, blank=True)
    dang_mo_dang_ky = models.BooleanField(default=False)
    tin_chi_toi_da = models.PositiveSmallIntegerField(default=24)
    cho_phep_cai_thien = models.BooleanField(default=True)
    gio_mo_dang_ky = models.DateTimeField(null=True, blank=True)
    gio_dong_dang_ky = models.DateTimeField(null=True, blank=True)
    da_xu_ly_dong = models.BooleanField(default=False)

    class Meta:
        verbose_name = "học kỳ"
        verbose_name_plural = "học kỳ"
        unique_together = ("loai", "nam_hoc")
        ordering = ["-nam_hoc", "loai"]

    def __str__(self):
        return f"{self.get_loai_display()} - {self.nam_hoc}"


class MonHoc(models.Model):
    ma_mon = models.CharField("mã môn", max_length=20, unique=True)
    ten_mon = models.CharField("tên môn", max_length=255)
    so_tin_chi = models.PositiveSmallIntegerField("số tín chỉ")

    class Meta:
        verbose_name = "môn học"
        verbose_name_plural = "môn học"

    def __str__(self):
        return f"{self.ma_mon} - {self.ten_mon}"

class MonTienQuyet(models.Model):
    mon_hoc = models.ForeignKey(
        MonHoc,
        on_delete=models.CASCADE,
        related_name="tien_quyet",
    )
    mon_tien_quyet = models.ForeignKey(
        MonHoc,
        on_delete=models.PROTECT,
        related_name="la_tien_quyet_cua",
    )
    ghi_chu = models.CharField(
        max_length=255,
        blank=True,
        default="",
    )

    class Meta:
        verbose_name = "môn tiên quyết"
        verbose_name_plural = "môn tiên quyết"
        constraints = [
            models.UniqueConstraint(
                fields=["mon_hoc", "mon_tien_quyet"],
                name="uniq_mon_tien_quyet_pair",
            ),
        ]

    def __str__(self):
        return (
            f"{self.mon_hoc.ma_mon} yêu cầu "
            f"{self.mon_tien_quyet.ma_mon}"
        )


class PhuongAnThoiKhoaBieu(models.Model):
    sinh_vien = models.ForeignKey(
        "SinhVien", on_delete=models.CASCADE, related_name="phuong_an_thoi_khoa_bieu"
    )
    hoc_ky = models.ForeignKey(
        HocKy, on_delete=models.CASCADE, related_name="phuong_an_thoi_khoa_bieu"
    )
    ten_phuong_an = models.CharField(max_length=100)
    lop_hoc_phan_ids = models.JSONField(default=list)
    so_ngay = models.PositiveSmallIntegerField(default=0)
    so_khoang_trong = models.PositiveSmallIntegerField(default=0)
    tong_tin_chi = models.PositiveSmallIntegerField(default=0)
    ngay_tao = models.DateTimeField(auto_now_add=True)
    ngay_cap_nhat = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "phương án thời khóa biểu"
        verbose_name_plural = "phương án thời khóa biểu"
        ordering = ["-ngay_cap_nhat", "ten_phuong_an", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["sinh_vien", "hoc_ky", "ten_phuong_an"],
                name="uniq_tkb_plan_student_term_name",
            ),
        ]

    def __str__(self):
        return f"{self.sinh_vien.mssv} - {self.ten_phuong_an}"


class GiangVien(models.Model):
    ma_gv = models.CharField("mã giảng viên", max_length=20, unique=True)
    ho_ten = models.CharField("họ tên", max_length=255)
    user = models.OneToOneField("auth.User", on_delete=models.CASCADE, null=True, blank=True)

    class Meta:
        verbose_name = "giảng viên"
        verbose_name_plural = "giảng viên"

    def __str__(self):
        return self.ho_ten


class PhongHoc(models.Model):
    ma_phong = models.CharField("mã phòng", max_length=20, unique=True)
    suc_chua = models.PositiveIntegerField("sức chứa", default=40)

    class Meta:
        verbose_name = "phòng học"
        verbose_name_plural = "phòng học"

    def __str__(self):
        return self.ma_phong


class LopHocPhan(models.Model):
    THU_TRONG_TUAN = [
        (2, "Thứ 2"), (3, "Thứ 3"), (4, "Thứ 4"),
        (5, "Thứ 5"), (6, "Thứ 6"), (7, "Thứ 7"), (8, "Chủ nhật"),
    ]

    # PROTECT: không cho xóa học kỳ / môn học đang có lớp, tránh mất lịch sử đăng ký và kết quả.
    hoc_ky = models.ForeignKey(HocKy, on_delete=models.PROTECT, null=True, blank=True, related_name="lop_hoc_phan")
    mon_hoc = models.ForeignKey(MonHoc, on_delete=models.PROTECT, related_name="lop_hoc_phan")
    ma_lop = models.CharField("mã lớp", max_length=30, unique=True)
    giang_vien = models.ForeignKey(GiangVien, on_delete=models.SET_NULL, null=True, blank=True)
    phong_hoc = models.ForeignKey(PhongHoc, on_delete=models.SET_NULL, null=True, blank=True)

    thu = models.PositiveSmallIntegerField(choices=THU_TRONG_TUAN)
    ca = models.PositiveSmallIntegerField(choices=CA_HOC)
    si_so_toi_da = models.PositiveIntegerField(default=60)
    si_so_toi_thieu = models.PositiveIntegerField(default=15)
    da_huy = models.BooleanField(default=False)

    class Meta:
        verbose_name = "lớp học phần"
        verbose_name_plural = "lớp học phần"
        constraints = [
            # Lớp "đang hoạt động" không được trùng phòng / giảng viên trong cùng học kỳ, thứ, ca.
            models.UniqueConstraint(
                fields=["hoc_ky", "phong_hoc", "thu", "ca"],
                condition=models.Q(da_huy=False, phong_hoc__isnull=False),
                name="uniq_phong_thu_ca_hoc_ky",
            ),
            models.UniqueConstraint(
                fields=["hoc_ky", "giang_vien", "thu", "ca"],
                condition=models.Q(da_huy=False, giang_vien__isnull=False),
                name="uniq_gv_thu_ca_hoc_ky",
            ),
        ]

    def __str__(self):
        return self.ma_lop

    @property
    def si_so_da_dang_ky(self):
        # Nếu queryset đã .annotate(so_dang_ky_cache=Count("dangky")) thì dùng luôn, tránh truy vấn lặp (N+1).
        if hasattr(self, "so_dang_ky_cache"):
            return self.so_dang_ky_cache
        return self.dangky_set.count()

    @property
    def con_cho_trong(self):
        return self.si_so_da_dang_ky < self.si_so_toi_da


class SinhVien(models.Model):
    mssv = models.CharField("MSSV", max_length=20, unique=True)
    ho_ten = models.CharField("họ tên", max_length=255)
    user = models.OneToOneField("auth.User", on_delete=models.CASCADE, null=True, blank=True)

    class Meta:
        verbose_name = "sinh viên"
        verbose_name_plural = "sinh viên"

    def __str__(self):
        return f"{self.mssv} - {self.ho_ten}"


class DangKy(models.Model):
    LOAI_DANG_KY = [
        ("hoc_moi", "Học mới"),
        ("hoc_lai", "Học lại"),
        ("cai_thien", "Học cải thiện"),
    ]
    sinh_vien = models.ForeignKey(SinhVien, on_delete=models.CASCADE, related_name="dang_ky")
    lop_hoc_phan = models.ForeignKey(LopHocPhan, on_delete=models.PROTECT)
    ngay_dang_ky = models.DateTimeField(auto_now_add=True)
    diem_tong_ket = models.DecimalField("điểm tổng kết", max_digits=4, decimal_places=2, null=True, blank=True)
    da_dat = models.BooleanField(null=True, blank=True)  # Đồng bộ theo điểm: > 4 đạt, <= 4 rớt; None = chưa có điểm
    loai = models.CharField(max_length=10, choices=LOAI_DANG_KY, default="hoc_moi")
    class Meta:
        verbose_name = "đăng ký"
        verbose_name_plural = "đăng ký"
        unique_together = ("sinh_vien", "lop_hoc_phan")

    def __str__(self):
        return f"{self.sinh_vien.mssv} - {self.lop_hoc_phan.ma_lop}"


class LichSuHocTap(models.Model):
    NGUON_CHOICES = [
        ("nhap_truc_tiep", "Lịch sử nhập bổ sung cũ"),
        ("dang_ky_cu", "Chuyển từ đăng ký cũ"),
        ("ket_qua_lop", "Kết quả từ lớp học phần"),
    ]
    sinh_vien = models.ForeignKey(SinhVien, on_delete=models.CASCADE, related_name="lich_su_hoc_tap")
    mon_hoc = models.ForeignKey(MonHoc, on_delete=models.PROTECT, related_name="lich_su_sinh_vien")
    lop_hoc_phan = models.ForeignKey(
        LopHocPhan, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="lich_su_hoc_tap",
    )
    hoc_ky = models.ForeignKey(HocKy, on_delete=models.SET_NULL, null=True, blank=True)
    diem_tong_ket = models.DecimalField("điểm tổng kết", max_digits=4, decimal_places=2, null=True, blank=True)
    da_dat = models.BooleanField(null=True, blank=True)  # Kết quả được đồng bộ theo điểm chính thức
    nguon = models.CharField(max_length=20, choices=NGUON_CHOICES, default="nhap_truc_tiep")
    ghi_chu = models.CharField(max_length=255, blank=True, default="")
    ngay_tao = models.DateTimeField(auto_now_add=True)
    ngay_cap_nhat = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "lịch sử học tập"
        verbose_name_plural = "lịch sử học tập"
        ordering = ["mon_hoc__ma_mon", "-ngay_cap_nhat"]
        constraints = [
            models.UniqueConstraint(
                fields=["sinh_vien", "mon_hoc"],
                condition=models.Q(nguon="nhap_truc_tiep", lop_hoc_phan__isnull=True),
                name="uniq_lich_su_nhap_truc_tiep_sv_mon",
            ),
        ]

    def __str__(self):
        return f"{self.sinh_vien.mssv} - {self.mon_hoc.ma_mon} ({self.get_nguon_display()})"


class CanBoDaoTao(models.Model):
    ma_cb = models.CharField("mã cán bộ", max_length=20, unique=True)
    ho_ten = models.CharField("họ tên", max_length=255)
    user = models.OneToOneField("auth.User", on_delete=models.CASCADE, null=True, blank=True)

    class Meta:
        verbose_name = "cán bộ đào tạo"
        verbose_name_plural = "cán bộ đào tạo"

    def __str__(self):
        return self.ho_ten
