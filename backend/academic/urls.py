from rest_framework.routers import DefaultRouter
from django.urls import path
from .views import (
    MonHocViewSet, DangKyViewSet, thong_tin_ca_nhan, thong_ke_tong_quan, lich_day_cua_toi,
    doi_mat_khau, mon_hoc_da_hoc, tra_cuu_mon_da_hoc,
    danh_sach_lop_nhap_diem, danh_sach_sinh_vien_lop_nhap_diem, cap_nhat_diem_lop_dang_ky,
    GiangVienQuanTriViewSet, PhongHocQuanTriViewSet,
    MonHocQuanTriViewSet, MonTienQuyetQuanTriViewSet,
    LopHocPhanQuanTriViewSet, SinhVienQuanTriViewSet,    
    HocKyViewSet, HocKyQuanTriViewSet, CanBoDaoTaoQuanTriViewSet, DangKyQuanTriViewSet,
    phuong_an_thoi_khoa_bieu, xoa_phuong_an_thoi_khoa_bieu,cap_nhat_diem_lop_hang_loat,
)
router = DefaultRouter()
router.register("mon-hoc", MonHocViewSet, basename="mon-hoc")
router.register("dang-ky", DangKyViewSet, basename="dang-ky")
router.register("hoc-ky", HocKyViewSet, basename="hoc-ky")

# Do Quản trị viên quản lý (chỉ tài khoản)
router.register("quan-tri/giang-vien", GiangVienQuanTriViewSet, basename="qt-giang-vien")
router.register("quan-tri/sinh-vien", SinhVienQuanTriViewSet, basename="qt-sinh-vien")
router.register("quan-tri/can-bo-dao-tao", CanBoDaoTaoQuanTriViewSet, basename="qt-can-bo-dao-tao")

# Do Cán bộ đào tạo quản lý (dữ liệu học vụ)
router.register("quan-tri/phong-hoc", PhongHocQuanTriViewSet, basename="qt-phong-hoc")
router.register("quan-tri/mon-hoc", MonHocQuanTriViewSet, basename="qt-mon-hoc")
router.register("quan-tri/mon-tien-quyet", MonTienQuyetQuanTriViewSet, basename="qt-mon-tien-quyet")
router.register("quan-tri/lop-hoc-phan", LopHocPhanQuanTriViewSet, basename="qt-lop-hoc-phan")
router.register("quan-tri/hoc-ky", HocKyQuanTriViewSet, basename="qt-hoc-ky")
router.register("quan-tri/ket-qua-dang-ky", DangKyQuanTriViewSet, basename="qt-ket-qua-dang-ky")

urlpatterns = [
    path("me/", thong_tin_ca_nhan, name="thong-tin-ca-nhan"),
    path("quan-tri/thong-ke/", thong_ke_tong_quan, name="thong-ke-tong-quan"),
    path("giang-vien/lich-day-cua-toi/", lich_day_cua_toi, name="lich-day-cua-toi"),
    path("giang-vien/lop-nhap-diem/", danh_sach_lop_nhap_diem, name="giang-vien-lop-nhap-diem"),
    path("giang-vien/lop-nhap-diem/<int:lop_id>/", danh_sach_sinh_vien_lop_nhap_diem, name="giang-vien-sinh-vien-lop-nhap-diem"),
    path("giang-vien/dang-ky/<int:dang_ky_id>/diem/", cap_nhat_diem_lop_dang_ky, name="giang-vien-cap-nhat-diem"),
    path("giang-vien/lop-nhap-diem/<int:lop_id>/diem-hang-loat/",cap_nhat_diem_lop_hang_loat,name="giang-vien-cap-nhat-diem-hang-loat",),
    path("doi-mat-khau/", doi_mat_khau, name="doi-mat-khau"),
    path("mon-hoc-da-hoc/", mon_hoc_da_hoc, name="mon-hoc-da-hoc"),
    path("phuong-an-tkb/", phuong_an_thoi_khoa_bieu, name="phuong-an-thoi-khoa-bieu"),
    path("phuong-an-tkb/<int:pk>/", xoa_phuong_an_thoi_khoa_bieu, name="xoa-phuong-an-thoi-khoa-bieu"),
    path("quan-tri/tra-cuu-mon-da-hoc/", tra_cuu_mon_da_hoc, name="tra-cuu-mon-da-hoc"),
] + router.urls