from django.contrib import admin

from .models import (
    MonHoc, PhuongAnThoiKhoaBieu, GiangVien, PhongHoc, LopHocPhan,
    SinhVien, DangKy, LichSuHocTap, HocKy, CanBoDaoTao,
)


@admin.register(HocKy)
class HocKyAdmin(admin.ModelAdmin):
    list_display = ("__str__", "dang_mo_dang_ky", "da_xu_ly_dong", "gio_mo_dang_ky", "gio_dong_dang_ky")


@admin.register(LopHocPhan)
class LopHocPhanAdmin(admin.ModelAdmin):
    list_display = ("ma_lop", "mon_hoc", "hoc_ky", "thu", "ca", "phong_hoc", "giang_vien", "da_huy")
    list_filter = ("hoc_ky", "da_huy")
    search_fields = ("ma_lop", "mon_hoc__ten_mon")


@admin.register(DangKy)
class DangKyAdmin(admin.ModelAdmin):
    list_display = ("sinh_vien", "lop_hoc_phan", "diem_tong_ket", "da_dat", "ngay_dang_ky")
    list_filter = ("lop_hoc_phan__hoc_ky", "da_dat")
    search_fields = ("sinh_vien__mssv", "lop_hoc_phan__ma_lop")
    readonly_fields = ("diem_tong_ket", "da_dat")


admin.site.register(MonHoc)
admin.site.register(GiangVien)
admin.site.register(PhongHoc)
admin.site.register(SinhVien)
admin.site.register(CanBoDaoTao)


@admin.register(LichSuHocTap)
class LichSuHocTapAdmin(admin.ModelAdmin):
    list_display = ("sinh_vien", "mon_hoc", "lop_hoc_phan", "diem_tong_ket", "da_dat", "nguon", "ngay_cap_nhat")
    list_filter = ("da_dat", "nguon", "hoc_ky")
    search_fields = ("sinh_vien__mssv", "sinh_vien__ho_ten", "mon_hoc__ma_mon", "mon_hoc__ten_mon")
    readonly_fields = ("diem_tong_ket", "da_dat")


@admin.register(PhuongAnThoiKhoaBieu)
class PhuongAnThoiKhoaBieuAdmin(admin.ModelAdmin):
    list_display = ("ten_phuong_an", "sinh_vien", "hoc_ky", "tong_tin_chi", "ngay_cap_nhat")
    list_filter = ("hoc_ky",)
    search_fields = ("ten_phuong_an", "sinh_vien__mssv", "sinh_vien__ho_ten")
    readonly_fields = ("ngay_tao", "ngay_cap_nhat")
