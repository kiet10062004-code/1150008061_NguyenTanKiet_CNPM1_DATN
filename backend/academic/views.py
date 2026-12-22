import re
from decimal import Decimal, InvalidOperation
from django.contrib.auth.models import User
from django.utils.crypto import get_random_string
from django.db import transaction
from django.db.models import Count, Prefetch, ProtectedError, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, viewsets
from rest_framework.filters import SearchFilter
from rest_framework.pagination import PageNumberPagination
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework import status
from .models import MonHoc, MonTienQuyet, PhuongAnThoiKhoaBieu, DangKy, LichSuHocTap, LopHocPhan, GiangVien, PhongHoc, SinhVien, HocKy, CanBoDaoTao
from .permissions import LaQuanTriVien, LaCanBoDaoTao, LaQuanTriHoacCanBoDaoTao
from .serializers import (
    MonHocSerializer, DangKySerializer, ThongTinCaNhanSerializer,
    PhongHocSerializer, MonHocQuanTriSerializer, MonTienQuyetSerializer,
    LopHocPhanQuanTriSerializer, SinhVienQuanTriSerializer, GiangVienQuanTriSerializer,
    LopHocPhanSerializer, HocKySerializer, CanBoDaoTaoQuanTriSerializer, DangKyQuanTriSerializer,
)





def xu_ly_hoc_ky_qua_han():

    now = timezone.now()

    hoc_ky_qua_han = HocKy.objects.filter(
        gio_dong_dang_ky__lte=now,
        da_xu_ly_dong=False,
    )

    for hk in hoc_ky_qua_han:
        with transaction.atomic():
            hk = HocKy.objects.select_for_update().get(pk=hk.pk)

            if hk.da_xu_ly_dong:
                continue

            if not hk.gio_dong_dang_ky or hk.gio_dong_dang_ky > now:
                continue

            hk.dang_mo_dang_ky = False
            hk.da_xu_ly_dong = True
            hk.save(
                update_fields=["dang_mo_dang_ky", "da_xu_ly_dong"]
            )

            lop_qs = (
                LopHocPhan.objects
                .filter(hoc_ky=hk, da_huy=False)
                .annotate(so_dk=Count("dangky"))
            )

            for lop in lop_qs:
                if lop.so_dk < lop.si_so_toi_thieu:
                    lop.da_huy = True
                    lop.save(update_fields=["da_huy"])

    with transaction.atomic():
        if HocKy.objects.filter(
            dang_mo_dang_ky=True,
            da_xu_ly_dong=False,
        ).exists():
            return

        hoc_ky_cho_mo = (
            HocKy.objects
            .filter(
                dang_mo_dang_ky=False,
                da_xu_ly_dong=False,
                gio_mo_dang_ky__isnull=False,
                gio_dong_dang_ky__isnull=False,
                gio_mo_dang_ky__lte=now,
                gio_dong_dang_ky__gt=now,
            )
            .order_by("gio_mo_dang_ky", "pk")
            .first()
        )

        if not hoc_ky_cho_mo:
            return

        hk = HocKy.objects.select_for_update().get(
            pk=hoc_ky_cho_mo.pk
        )

        if (
            not hk.da_xu_ly_dong
            and not hk.dang_mo_dang_ky
            and hk.gio_mo_dang_ky
            and hk.gio_dong_dang_ky
            and hk.gio_mo_dang_ky <= now
            and hk.gio_dong_dang_ky > now
            and not HocKy.objects.filter(
                dang_mo_dang_ky=True,
                da_xu_ly_dong=False,
            ).exists()
        ):
            hk.dang_mo_dang_ky = True
            hk.save(update_fields=["dang_mo_dang_ky"])




def hoc_ky_hien_tai():
    hk = HocKy.objects.filter(dang_mo_dang_ky=True).first()
    if hk:
        return hk
    hom_nay = timezone.localdate()
    return HocKy.objects.filter(ngay_bat_dau__lte=hom_nay, ngay_ket_thuc__gte=hom_nay).first()


def dang_ky_da_hoc(sinh_vien):

    qs = DangKy.objects.filter(
        sinh_vien=sinh_vien,
        lop_hoc_phan__hoc_ky__da_xu_ly_dong=True,
        lop_hoc_phan__da_huy=False,
    )
    hk = hoc_ky_hien_tai()
    if hk:
        qs = qs.filter(~Q(lop_hoc_phan__hoc_ky=hk) | Q(da_dat__isnull=False))
    return qs.select_related(
        "lop_hoc_phan__mon_hoc", "lop_hoc_phan__hoc_ky",
        "lop_hoc_phan__giang_vien", "lop_hoc_phan__phong_hoc",
    )


def lop_co_si_so():
    return LopHocPhan.objects.annotate(so_dang_ky_cache=Count("dangky"))


class QuanTriPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = "page_size"
    max_page_size = 100


class OptionalAdminPaginationMixin:
    pagination_class = QuanTriPagination
    filter_backends = [SearchFilter]

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        if request.query_params.get("paginate") != "1":
            # Danh sách cho dropdown: trả về đầy đủ, không phân trang
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page, many=True)
        return self.get_paginated_response(serializer.data)


class XoaAnToanMixin:
    thong_bao_bao_ve = "Không thể xóa vì dữ liệu này đang được sử dụng."

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            raise ValidationError(self.thong_bao_bao_ve)


class XoaKemTaiKhoanMixin:

    @transaction.atomic
    def perform_destroy(self, instance):
        user = instance.user
        instance.delete()
        if user and not user.is_staff and not user.is_superuser:
            user.delete()

def _du_lieu_hoc_ky(hoc_ky):
    if not hoc_ky:
        return {
            "hoc_ky": None,
            "hoc_ky_hien_thi": "Lịch sử bổ sung (chưa xác định học kỳ)",
            "hoc_ky_nam_hoc": None,
            "hoc_ky_loai": None,
        }
    return {
        "hoc_ky": hoc_ky.id,
        "hoc_ky_hien_thi": str(hoc_ky),
        "hoc_ky_nam_hoc": hoc_ky.nam_hoc,
        "hoc_ky_loai": hoc_ky.loai,
    }


def _diem_number(diem):
    return float(diem) if diem is not None else None


def _ket_qua_lich_su(sinh_vien, hoc_ky_id=None, chi_chua_xac_dinh=False):
    """
    Gộp lịch sử bổ sung với kết quả lớp học phần, giữ điểm và học kỳ.

    - Không truyền bộ lọc: trả toàn bộ lịch sử (tương thích API cũ).
    - hoc_ky_id: chỉ lấy lịch sử thuộc học kỳ được chọn.
    - chi_chua_xac_dinh: chỉ lấy bản ghi nhập trực tiếp chưa gắn học kỳ.
    """
    rows = []
    da_co = set()
    histories = LichSuHocTap.objects.filter(sinh_vien=sinh_vien)
    if hoc_ky_id is not None:
        # Nếu còn liên kết lớp, học kỳ của lớp là nguồn sự thật.
        # Lịch sử nhập trực tiếp không có lớp dùng FK hoc_ky riêng.
        histories = histories.filter(
            Q(lop_hoc_phan__hoc_ky_id=hoc_ky_id)
            | Q(lop_hoc_phan__isnull=True, hoc_ky_id=hoc_ky_id)
        )
    elif chi_chua_xac_dinh:
        histories = histories.filter(lop_hoc_phan__isnull=True, hoc_ky__isnull=True)
    histories = histories.select_related(
        "mon_hoc", "hoc_ky", "lop_hoc_phan__hoc_ky"
    ).order_by("-ngay_cap_nhat", "-id")
    for hs in histories:
        lop = hs.lop_hoc_phan
        if lop and (lop.da_huy or not (lop.hoc_ky and lop.hoc_ky.da_xu_ly_dong)):
            continue
        key = (hs.mon_hoc_id, hs.lop_hoc_phan_id)
        if key in da_co:
            continue
        da_co.add(key)
        lop_detail = None
        if lop:
            lop_detail = {
                "id": lop.id, "ma_lop": lop.ma_lop, "ten_mon": hs.mon_hoc.ten_mon,
                "ma_mon": hs.mon_hoc.ma_mon, "so_tin_chi": hs.mon_hoc.so_tin_chi,
                "thu": lop.thu, "ca": lop.ca, "da_huy": lop.da_huy,
            }
        hoc_ky = lop.hoc_ky if lop else hs.hoc_ky
        rows.append({
            "id": f"ls-{hs.id}", "sinh_vien": sinh_vien.id,
            "lop_hoc_phan": hs.lop_hoc_phan_id, "lop_hoc_phan_detail": lop_detail,
            "mon_hoc": hs.mon_hoc_id, "ma_mon": hs.mon_hoc.ma_mon,
            "ten_mon": hs.mon_hoc.ten_mon, "so_tin_chi": hs.mon_hoc.so_tin_chi,
            **_du_lieu_hoc_ky(hoc_ky),
            "diem_tong_ket": _diem_number(hs.diem_tong_ket),
            "da_dat": hs.da_dat, "nguon": hs.nguon, "ngay_dang_ky": hs.ngay_tao,
        })
    # Tương thích các lượt đăng ký cũ chưa có bản ghi LichSuHocTap tương ứng.
    dang_ky_cu = dang_ky_da_hoc(sinh_vien)
    if hoc_ky_id is not None:
        dang_ky_cu = dang_ky_cu.filter(lop_hoc_phan__hoc_ky_id=hoc_ky_id)
    elif chi_chua_xac_dinh:
        dang_ky_cu = dang_ky_cu.none()
    for dk in dang_ky_cu.select_related("lop_hoc_phan__mon_hoc", "lop_hoc_phan__hoc_ky"):
        lop = dk.lop_hoc_phan
        key = (lop.mon_hoc_id, lop.id)
        if key in da_co:
            continue
        mon = lop.mon_hoc
        rows.append({
            "id": dk.id, "sinh_vien": sinh_vien.id, "lop_hoc_phan": lop.id,
            "lop_hoc_phan_detail": {
                "id": lop.id, "ma_lop": lop.ma_lop, "ten_mon": mon.ten_mon,
                "ma_mon": mon.ma_mon, "so_tin_chi": mon.so_tin_chi,
                "thu": lop.thu, "ca": lop.ca, "da_huy": lop.da_huy,
            },
            "mon_hoc": mon.id, "ma_mon": mon.ma_mon, "ten_mon": mon.ten_mon,
            "so_tin_chi": mon.so_tin_chi, **_du_lieu_hoc_ky(lop.hoc_ky),
            "diem_tong_ket": _diem_number(dk.diem_tong_ket),
            "da_dat": dk.da_dat, "nguon": "dang_ky",
            "ngay_dang_ky": dk.ngay_dang_ky,
        })
    return sorted(
        rows,
        key=lambda r: (
            str(r.get("hoc_ky_nam_hoc") or ""),
            int(r.get("hoc_ky_loai") or 0),
            str(r.get("ma_mon") or ""),
            str(r.get("id") or ""),
        ),
        reverse=True,
    )


def tinh_trang_thai_hoc_sinh_vien(sinh_vien):
    """Tổng hợp trạng thái môn từ lịch sử độc lập và DangKy cũ, chỉ đọc lịch sử một lần."""
    ket_qua = {}
    rows = _ket_qua_lich_su(sinh_vien)
    for row in rows:
        mon_id, da_dat = row["mon_hoc"], row["da_dat"]
        hien_tai = ket_qua.get(mon_id)
        if da_dat is True:
            ket_qua[mon_id] = "cai_thien"
        elif da_dat is False and hien_tai != "cai_thien":
            ket_qua[mon_id] = "hoc_lai"
        elif da_dat is None and hien_tai is None:
            ket_qua[mon_id] = "cho_ket_qua"
    # Từng rớt và đang chờ điểm học lại: vẫn là chờ kết quả
    for row in rows:
        if row["da_dat"] is None and ket_qua.get(row["mon_hoc"]) != "cai_thien":
            ket_qua[row["mon_hoc"]] = "cho_ket_qua"
    return ket_qua


def tinh_trang_thai_hoc(user):
    """Trạng thái học được tổng hợp từ lịch sử riêng và dữ liệu DangKy tương thích."""
    if not hasattr(user, "sinhvien"):
        return {}
    return tinh_trang_thai_hoc_sinh_vien(user.sinhvien)


class MonHocViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = MonHocSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        hoc_ky_mo = HocKy.objects.filter(dang_mo_dang_ky=True).first()
        if not hoc_ky_mo:
            return MonHoc.objects.none()

        lop_qs = LopHocPhan.objects.filter(hoc_ky=hoc_ky_mo, da_huy=False).annotate(so_dang_ky_cache=Count("dangky")).order_by("ma_lop")
        qs = (
            MonHoc.objects.filter(lop_hoc_phan__hoc_ky=hoc_ky_mo, lop_hoc_phan__da_huy=False)
            .distinct()
            .order_by("ma_mon")
            .prefetch_related(
                Prefetch("lop_hoc_phan", queryset=lop_qs),
            )
        )

        user = self.request.user
        if hasattr(user, "sinhvien") and not hoc_ky_mo.cho_phep_cai_thien:
            # Bao gồm cả kết quả nhập trực tiếp vào LichSuHocTap và DangKy cũ.
            mon_da_dat_ids = [
                mon_id for mon_id, trang_thai in tinh_trang_thai_hoc(user).items()
                if trang_thai == "cai_thien"
            ]
            qs = qs.exclude(id__in=mon_da_dat_ids)
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["trang_thai_map"] = tinh_trang_thai_hoc(self.request.user)
        ctx["mon_da_dat_ids"] = {
            mon_id for mon_id, trang_thai in ctx["trang_thai_map"].items()
            if trang_thai == "cai_thien"
        }
        return ctx

    def list(self, request, *args, **kwargs):
        xu_ly_hoc_ky_qua_han()
        return super().list(request, *args, **kwargs)


class HocKyViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = HocKy.objects.all()
    serializer_class = HocKySerializer
    permission_classes = [permissions.IsAuthenticated]

    def list(self, request, *args, **kwargs):
        xu_ly_hoc_ky_qua_han()
        return super().list(request, *args, **kwargs)


class DangKyViewSet(viewsets.ModelViewSet):
    """Đăng ký / xem / hủy đăng ký của chính sinh viên đang đăng nhập (chỉ học kỳ hiện tại)."""
    serializer_class = DangKySerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "post", "delete", "head", "options"]  # không cho PUT/PATCH (đổi lớp lách luật)

    def get_queryset(self):
        user = self.request.user
        if not hasattr(user, "sinhvien"):
            return DangKy.objects.none()
        hoc_ky_id = self.request.query_params.get("hoc_ky")
        if hoc_ky_id:
            try:
                hoc_ky = HocKy.objects.get(pk=hoc_ky_id)
            except (HocKy.DoesNotExist, TypeError, ValueError):
                return DangKy.objects.none()
        else:
            hoc_ky = hoc_ky_hien_tai()
        if not hoc_ky:
            return DangKy.objects.none()
        return DangKy.objects.filter(
            sinh_vien=user.sinhvien, lop_hoc_phan__hoc_ky=hoc_ky
        ).prefetch_related(Prefetch(
            "lop_hoc_phan",
            queryset=lop_co_si_so().select_related("mon_hoc", "giang_vien", "phong_hoc", "hoc_ky"),
        )).order_by("lop_hoc_phan__thu", "lop_hoc_phan__ca", "lop_hoc_phan__ma_lop")

    def _lay_sinh_vien(self):
        user = self.request.user
        if not hasattr(user, "sinhvien"):
            raise ValidationError("Tài khoản này chưa được gắn với hồ sơ sinh viên.")
        return user.sinhvien

    @staticmethod
    def kiem_tra_dang_ky(sv, lop):
        now = timezone.now()
        hk = lop.hoc_ky

        if lop.da_huy:
            raise ValidationError(f"Lớp {lop.ma_lop} đã bị hủy do không đủ sĩ số tối thiểu.")
        if hk is None:
            raise ValidationError(f"Lớp {lop.ma_lop} chưa thuộc học kỳ nào.")
        if hk.gio_mo_dang_ky and now < hk.gio_mo_dang_ky:
            raise ValidationError(
                f"Chưa đến thời gian mở đăng ký (mở lúc {timezone.localtime(hk.gio_mo_dang_ky).strftime('%H:%M %d/%m/%Y')})."
            )
        if hk.gio_dong_dang_ky and now >= hk.gio_dong_dang_ky:
            raise ValidationError("Đã hết thời gian đăng ký của học kỳ này.")
        if not hk.dang_mo_dang_ky or hk.da_xu_ly_dong:
            raise ValidationError("Học kỳ này hiện không mở đăng ký.")

        if DangKy.objects.filter(sinh_vien=sv, lop_hoc_phan=lop).exists():
            raise ValidationError(f"Bạn đã đăng ký lớp {lop.ma_lop} rồi.")
        if DangKy.objects.filter(
            sinh_vien=sv, lop_hoc_phan__mon_hoc=lop.mon_hoc, lop_hoc_phan__hoc_ky=hk, lop_hoc_phan__da_huy=False
        ).exists():
            raise ValidationError(f"Bạn đã đăng ký một lớp khác của môn {lop.mon_hoc.ten_mon} trong học kỳ này.")

        lich_su_rows = _ket_qua_lich_su(sv)

        lich_su_mon = [
            row for row in lich_su_rows
            if row["mon_hoc"] == lop.mon_hoc_id
        ]
        da_dat_mon = any(row["da_dat"] is True for row in lich_su_mon)
        rot_mon = any(row["da_dat"] is False for row in lich_su_mon)
        dang_cho_ket_qua = any(row["da_dat"] is None for row in lich_su_mon)
        if dang_cho_ket_qua:
            raise ValidationError(
                f"Môn {lop.mon_hoc.ten_mon} đang chờ kết quả học tập; vui lòng chờ cập nhật kết quả trước khi đăng ký lại."
            )
        if da_dat_mon:
            if not hk.cho_phep_cai_thien:
                raise ValidationError(
                    f"Bạn đã hoàn thành môn {lop.mon_hoc.ten_mon}, học kỳ này không mở đăng ký học cải thiện."
                )
            loai = "cai_thien"
        elif rot_mon:
            loai = "hoc_lai"
        else:
            loai = "hoc_moi"
        mon_da_dat_ids = {
            row["mon_hoc"]
            for row in lich_su_rows
            if row["da_dat"] is True
        }

        cac_dieu_kien = MonTienQuyet.objects.filter(
            mon_hoc=lop.mon_hoc
        ).select_related("mon_tien_quyet")

        mon_con_thieu = [
            dieu_kien.mon_tien_quyet
            for dieu_kien in cac_dieu_kien
            if dieu_kien.mon_tien_quyet_id not in mon_da_dat_ids
        ]

        if mon_con_thieu:
            danh_sach_thieu = ", ".join(
                f"{mon.ma_mon} - {mon.ten_mon}"
                for mon in mon_con_thieu
            )

            raise ValidationError(
                f"Chưa đủ điều kiện tiên quyết để đăng ký "
                f"{lop.mon_hoc.ten_mon}. "
                f"Bạn cần hoàn thành: {danh_sach_thieu}."
            )
        if DangKy.objects.filter(lop_hoc_phan=lop).count() >= lop.si_so_toi_da:
            raise ValidationError(f"Lớp {lop.ma_lop} đã đầy, vui lòng chọn lớp khác.")

        if DangKy.objects.filter(
            sinh_vien=sv, lop_hoc_phan__hoc_ky=hk, lop_hoc_phan__da_huy=False,
            lop_hoc_phan__thu=lop.thu, lop_hoc_phan__ca=lop.ca,
        ).exists():
            raise ValidationError(f"Bạn đã đăng ký lớp khác trùng {lop.get_thu_display()}, Ca {lop.ca} trong học kỳ này.")

        da_dang_ky_tc = DangKy.objects.filter(
            sinh_vien=sv, lop_hoc_phan__hoc_ky=hk, lop_hoc_phan__da_huy=False
        ).aggregate(tong=Sum("lop_hoc_phan__mon_hoc__so_tin_chi"))["tong"] or 0
        if da_dang_ky_tc + lop.mon_hoc.so_tin_chi > hk.tin_chi_toi_da:
            raise ValidationError(
                f"Vượt quá giới hạn {hk.tin_chi_toi_da} tín chỉ/học kỳ (đã đăng ký {da_dang_ky_tc} tín chỉ)."
            )

        return loai

    def perform_create(self, serializer):
        sv = self._lay_sinh_vien()
        lop_id = serializer.validated_data["lop_hoc_phan"].id

        with transaction.atomic():
            SinhVien.objects.select_for_update().get(pk=sv.pk)
            lop = LopHocPhan.objects.select_for_update().get(pk=lop_id)

            loai = self.kiem_tra_dang_ky(sv, lop)
            serializer.save(
                sinh_vien=sv,
                lop_hoc_phan=lop,
                loai=loai
            )

    @action(detail=False, methods=["post"], url_path="hang-loat")
    def hang_loat(self, request):
        sv = self._lay_sinh_vien()
        ids = request.data.get("lop_hoc_phan_ids")
        if not isinstance(ids, list) or not ids:
            raise ValidationError("Chưa chọn lớp nào để đăng ký.")
        try:
            ids = sorted({int(i) for i in ids})
        except (TypeError, ValueError):
            raise ValidationError("Danh sách lớp không hợp lệ.")

        with transaction.atomic():
            SinhVien.objects.select_for_update().get(pk=sv.pk)
            cac_lop = {l.id: l for l in LopHocPhan.objects.select_for_update().filter(id__in=ids).order_by("id")}
            if len(cac_lop) != len(ids):
                raise ValidationError("Có lớp học phần không tồn tại.")

            da_tao = []
            for lop_id in ids:
                lop = cac_lop[lop_id]
                try:
                    loai = self.kiem_tra_dang_ky(sv, lop)
                except ValidationError as e:
                    chi_tiet = " ".join(str(d) for d in e.detail) if isinstance(e.detail, list) else str(e.detail)
                    raise ValidationError(f"Không đăng ký được [{lop.ma_lop}]: {chi_tiet} (chưa có lớp nào được đăng ký).")
                da_tao.append(DangKy.objects.create(sinh_vien=sv, lop_hoc_phan=lop, loai=loai))

        du_lieu = DangKySerializer(da_tao, many=True, context=self.get_serializer_context()).data
        return Response(du_lieu, status=201)

    def perform_destroy(self, instance):
        # Đóng kỳ ngay tại request này để không phụ thuộc độ trễ của APScheduler.
        xu_ly_hoc_ky_qua_han()
        hk = instance.lop_hoc_phan.hoc_ky
        if hk:
            hk.refresh_from_db()
        now = timezone.now()
        if (
            not hk or not hk.dang_mo_dang_ky or hk.da_xu_ly_dong
            or (hk.gio_mo_dang_ky and now < hk.gio_mo_dang_ky)
            or (hk.gio_dong_dang_ky and now > hk.gio_dong_dang_ky)
            or instance.da_dat is not None or instance.lop_hoc_phan.da_huy
        ):
            raise ValidationError("Chỉ được hủy lớp khi học kỳ còn trong thời gian cho phép đăng ký và lớp chưa chốt kết quả.")
        instance.delete()


def _du_lieu_phuong_an(plan):
    ids = plan.lop_hoc_phan_ids if isinstance(plan.lop_hoc_phan_ids, list) else []
    cac_lop = LopHocPhan.objects.filter(id__in=ids).select_related(
        "mon_hoc", "giang_vien", "phong_hoc", "hoc_ky"
    ).annotate(so_dang_ky_cache=Count("dangky"))
    theo_id = {lop.id: lop for lop in cac_lop}
    lop_map = {}
    now = timezone.now()
    hoc_ky_hop_le = bool(plan.hoc_ky and plan.hoc_ky.dang_mo_dang_ky and not plan.hoc_ky.da_xu_ly_dong)
    if plan.hoc_ky and (
        (plan.hoc_ky.gio_mo_dang_ky and now < plan.hoc_ky.gio_mo_dang_ky)
        or (plan.hoc_ky.gio_dong_dang_ky and now > plan.hoc_ky.gio_dong_dang_ky)
    ):
        hoc_ky_hop_le = False
    hop_le = len(theo_id) == len(ids) and hoc_ky_hop_le
    cac_dang_ky = list(DangKy.objects.filter(
        sinh_vien=plan.sinh_vien, lop_hoc_phan__hoc_ky=plan.hoc_ky, lop_hoc_phan__da_huy=False
    ).select_related("lop_hoc_phan__mon_hoc"))
    ma_mon_da_dang_ky = {dk.lop_hoc_phan.mon_hoc.ma_mon for dk in cac_dang_ky}
    o_da_dang_ky = {(dk.lop_hoc_phan.thu, dk.lop_hoc_phan.ca) for dk in cac_dang_ky}
    da_xet_mon, da_xet_o = set(), set()
    tin_chi = sum(dk.lop_hoc_phan.mon_hoc.so_tin_chi for dk in cac_dang_ky)
    lich_su_rows = _ket_qua_lich_su(plan.sinh_vien)
    trang_thai_sv = {}
    for row in lich_su_rows:
        mon_id, da_dat = row["mon_hoc"], row["da_dat"]
        trang_thai = trang_thai_sv.get(mon_id)
        if da_dat is True:
            trang_thai_sv[mon_id] = "cai_thien"
        elif da_dat is False and trang_thai != "cai_thien":
            trang_thai_sv[mon_id] = "hoc_lai"
        elif da_dat is None and trang_thai is None:
            trang_thai_sv[mon_id] = "cho_ket_qua"
        mon_dang_cho = {row["mon_hoc"] for row in lich_su_rows if row["da_dat"] is None}
    mon_da_dat = {row["mon_hoc"] for row in lich_su_rows if row["da_dat"] is True}
    thieu_tien_quyet = set(
        MonTienQuyet.objects.filter(mon_hoc_id__in=[lop.mon_hoc_id for lop in theo_id.values()])
        .exclude(mon_tien_quyet_id__in=mon_da_dat)
        .values_list("mon_hoc_id", flat=True)
    )        
    for lop_id in ids:
        lop = theo_id.get(lop_id)
        if not lop:
            hop_le = False
            continue
        mon = lop.mon_hoc
        lop_map[mon.ma_mon] = {
            "id": lop.id, "ma_lop": lop.ma_lop, "ma_mon": mon.ma_mon,
            "ten_mon": mon.ten_mon, "so_tin_chi": mon.so_tin_chi,
            "thu": lop.thu, "ca": lop.ca,
            "ten_giang_vien": lop.giang_vien.ho_ten if lop.giang_vien else "",
            "ten_phong": lop.phong_hoc.ma_phong if lop.phong_hoc else "",
            "si_so_toi_da": lop.si_so_toi_da,
            "si_so_da_dang_ky": lop.so_dang_ky_cache,
            "da_huy": lop.da_huy,
        }
        khoa_o = (lop.thu, lop.ca)
        if (
            lop.hoc_ky_id != plan.hoc_ky_id or lop.da_huy or not lop.con_cho_trong
            or lop.thu not in range(2, 7)
            or mon.ma_mon in ma_mon_da_dang_ky or mon.ma_mon in da_xet_mon
            or khoa_o in o_da_dang_ky or khoa_o in da_xet_o
        ):
            hop_le = False
        # Đồng bộ các quy tắc trạng thái học mà không gọi validator truy vấn DB lặp
        # cho từng lớp trong mỗi phương án được liệt kê.
        trang_thai = trang_thai_sv.get(mon.id, "hoc_moi")
        if mon.id in mon_dang_cho or mon.id in thieu_tien_quyet:
            hop_le = False
        if trang_thai == "cai_thien" and plan.hoc_ky and not plan.hoc_ky.cho_phep_cai_thien:
            hop_le = False
        da_xet_mon.add(mon.ma_mon)
        da_xet_o.add(khoa_o)
        tin_chi += mon.so_tin_chi
    if plan.hoc_ky and tin_chi > plan.hoc_ky.tin_chi_toi_da:
        hop_le = False
    return {
        "id": plan.id, "ten_phuong_an": plan.ten_phuong_an,
        "hoc_ky": plan.hoc_ky_id, "hoc_ky_hien_thi": str(plan.hoc_ky),
        "lop_hoc_phan_ids": ids, "lop": lop_map, "hieu_luc": hop_le,
        "so_ngay": plan.so_ngay, "so_khoang_trong": plan.so_khoang_trong,
        "tong_tin_chi": plan.tong_tin_chi,
        "ngay_tao": plan.ngay_tao, "ngay_cap_nhat": plan.ngay_cap_nhat,
    }


@api_view(["GET", "POST"])
@permission_classes([permissions.IsAuthenticated])
@transaction.atomic
def phuong_an_thoi_khoa_bieu(request):
    """Lưu và liệt kê phương án xếp lịch của chính sinh viên; lưu không đồng nghĩa đăng ký."""
    if not hasattr(request.user, "sinhvien"):
        return Response({"detail": "Chỉ sinh viên mới có thể lưu phương án thời khóa biểu."}, status=403)
    sv = request.user.sinhvien
    xu_ly_hoc_ky_qua_han()
    hoc_ky = HocKy.objects.filter(dang_mo_dang_ky=True).first()

    if request.method == "GET":
        plans = PhuongAnThoiKhoaBieu.objects.filter(sinh_vien=sv).select_related("sinh_vien", "hoc_ky")
        hoc_ky_query = request.query_params.get("hoc_ky")
        if hoc_ky_query:
            try:
                plans = plans.filter(hoc_ky_id=int(hoc_ky_query))
            except (TypeError, ValueError):
                raise ValidationError({"hoc_ky": "Mã học kỳ không hợp lệ."})
        return Response([_du_lieu_phuong_an(plan) for plan in plans[:100]])

    if not hoc_ky or hoc_ky.da_xu_ly_dong:
        raise ValidationError("Hiện không có học kỳ mở đăng ký để lưu phương án.")
    ten = str(request.data.get("ten_phuong_an", "")).strip()
    if not ten:
        raise ValidationError({"ten_phuong_an": "Hãy nhập tên phương án."})
    if len(ten) > 100:
        raise ValidationError({"ten_phuong_an": "Tên phương án không được vượt quá 100 ký tự."})
    ids_raw = request.data.get("lop_hoc_phan_ids")
    if not isinstance(ids_raw, list) or not ids_raw:
        raise ValidationError({"lop_hoc_phan_ids": "Phương án phải chứa ít nhất một lớp."})
    if len(ids_raw) > 30:
        raise ValidationError({"lop_hoc_phan_ids": "Một phương án không được vượt quá 30 lớp."})
    try:
        ids = [int(v) for v in ids_raw]
    except (TypeError, ValueError):
        raise ValidationError({"lop_hoc_phan_ids": "Danh sách lớp không hợp lệ."})
    if len(set(ids)) != len(ids):
        raise ValidationError({"lop_hoc_phan_ids": "Danh sách chứa lớp bị lặp."})

    cac_lop = list(LopHocPhan.objects.filter(id__in=ids).select_related("mon_hoc", "hoc_ky"))
    if len(cac_lop) != len(ids):
        raise ValidationError("Có lớp học phần không tồn tại.")
    theo_id = {lop.id: lop for lop in cac_lop}
    cac_lop = [theo_id[i] for i in ids]
    if any(lop.hoc_ky_id != hoc_ky.id for lop in cac_lop):
        raise ValidationError("Tất cả lớp trong phương án phải thuộc học kỳ đang mở.")

    da_dang_ky = list(DangKy.objects.filter(
        sinh_vien=sv, lop_hoc_phan__hoc_ky=hoc_ky, lop_hoc_phan__da_huy=False
    ).select_related("lop_hoc_phan__mon_hoc"))
    ma_mon_hien_co = {dk.lop_hoc_phan.mon_hoc.ma_mon for dk in da_dang_ky}
    o_da_ban = {(dk.lop_hoc_phan.thu, dk.lop_hoc_phan.ca) for dk in da_dang_ky}
    ma_mon_chon, o_chon = set(), set()
    for lop in cac_lop:
        if lop.thu not in range(2, 7):
            raise ValidationError(f"Lớp {lop.ma_lop} học cuối tuần; phương án chỉ hỗ trợ Thứ 2 đến Thứ 6.")
        if lop.da_huy:
            raise ValidationError(f"Lớp {lop.ma_lop} đã bị hủy.")
        if not lop.con_cho_trong:
            raise ValidationError(f"Lớp {lop.ma_lop} đã đầy.")
        if lop.mon_hoc.ma_mon in ma_mon_hien_co or lop.mon_hoc.ma_mon in ma_mon_chon:
            raise ValidationError(f"Phương án chứa môn đã đăng ký hoặc chọn lặp: {lop.mon_hoc.ten_mon}.")
        if (lop.thu, lop.ca) in o_da_ban or (lop.thu, lop.ca) in o_chon:
            raise ValidationError(f"Phương án có xung đột lịch tại {lop.get_thu_display()}, ca {lop.ca}.")
        DangKyViewSet.kiem_tra_dang_ky(sv, lop)  # chạy lại quy tắc nghiệp vụ nhưng không ghi DangKy
        ma_mon_chon.add(lop.mon_hoc.ma_mon)
        o_chon.add((lop.thu, lop.ca))

    tin_chi_hien_co = sum(dk.lop_hoc_phan.mon_hoc.so_tin_chi for dk in da_dang_ky)
    tin_chi_chon = sum(lop.mon_hoc.so_tin_chi for lop in cac_lop)
    if tin_chi_hien_co + tin_chi_chon > hoc_ky.tin_chi_toi_da:
        raise ValidationError(f"Phương án vượt giới hạn {hoc_ky.tin_chi_toi_da} tín chỉ/học kỳ.")

    theo_ngay = {}
    for lop in cac_lop:
        theo_ngay.setdefault(lop.thu, []).append(lop.ca)
    so_khoang_trong = 0
    for cac_ca in theo_ngay.values():
        cac_ca.sort()
        so_khoang_trong += sum(b - a - 1 for a, b in zip(cac_ca, cac_ca[1:]))
    plan, _ = PhuongAnThoiKhoaBieu.objects.update_or_create(
        sinh_vien=sv, hoc_ky=hoc_ky, ten_phuong_an=ten,
        defaults={"lop_hoc_phan_ids": ids, "so_ngay": len(theo_ngay),
                  "so_khoang_trong": so_khoang_trong, "tong_tin_chi": tin_chi_chon},
    )
    return Response(_du_lieu_phuong_an(plan), status=201)


@api_view(["DELETE"])
@permission_classes([permissions.IsAuthenticated])
def xoa_phuong_an_thoi_khoa_bieu(request, pk):
    if not hasattr(request.user, "sinhvien"):
        return Response({"detail": "Chỉ sinh viên mới có thể xóa phương án."}, status=403)
    plan = get_object_or_404(PhuongAnThoiKhoaBieu, pk=pk, sinh_vien=request.user.sinhvien)
    plan.delete()
    return Response(status=204)


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def thong_tin_ca_nhan(request):
    serializer = ThongTinCaNhanSerializer(request.user)
    return Response(serializer.data)


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def mon_hoc_da_hoc(request):

    user = request.user
    if not hasattr(user, "sinhvien"):
        return Response({"detail": "Tài khoản này chưa được gắn với hồ sơ sinh viên."}, status=403)

    hoc_ky_param = request.query_params.get("hoc_ky")
    if hoc_ky_param is None:
        return Response(_ket_qua_lich_su(user.sinhvien))

    if hoc_ky_param == "chua_xac_dinh":
        return Response(_ket_qua_lich_su(user.sinhvien, chi_chua_xac_dinh=True))

    try:
        hoc_ky_id = int(hoc_ky_param)
    except (TypeError, ValueError):
        return Response({"detail": "Mã học kỳ không hợp lệ."}, status=400)

    if not HocKy.objects.filter(pk=hoc_ky_id).exists():
        return Response({"detail": "Học kỳ không tồn tại."}, status=404)

    return Response(_ket_qua_lich_su(user.sinhvien, hoc_ky_id=hoc_ky_id))



@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def lich_day_cua_toi(request):
    xu_ly_hoc_ky_qua_han()
    user = request.user
    if not hasattr(user, "giangvien"):
        return Response({"detail": "Tài khoản này chưa được gắn với hồ sơ giảng viên."}, status=403)

    hoc_ky_id = request.query_params.get("hoc_ky")
    if hoc_ky_id is not None:
        try:
            hoc_ky_id = int(hoc_ky_id)
        except (TypeError, ValueError):
            return Response({"detail": "Mã học kỳ không hợp lệ."}, status=400)
        try:
            hoc_ky = HocKy.objects.get(pk=hoc_ky_id)
        except HocKy.DoesNotExist:
            return Response({"detail": "Học kỳ không tồn tại."}, status=404)
    else:
        hoc_ky = hoc_ky_hien_tai()

    if not hoc_ky:
        return Response([])

    danh_sach = (
        lop_co_si_so()
        .filter(giang_vien=user.giangvien, hoc_ky=hoc_ky, da_huy=False)
        .select_related("mon_hoc", "phong_hoc", "giang_vien")
        .order_by("thu", "ca", "ma_lop")
    )
    return Response(LopHocPhanSerializer(danh_sach, many=True).data)


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def danh_sach_lop_nhap_diem(request):
    """Danh sách lớp được phân công cho giảng viên hiện tại, theo tất cả học kỳ."""
    user = request.user
    if not hasattr(user, "giangvien"):
        return Response({"detail": "Tài khoản này chưa được gắn với hồ sơ giảng viên."}, status=403)

    queryset = (
        LopHocPhan.objects.filter(giang_vien=user.giangvien, da_huy=False, hoc_ky__isnull=False)
        .select_related("hoc_ky", "mon_hoc", "phong_hoc")
        .annotate(
            so_sinh_vien=Count("dangky"),
            so_chua_nhap_diem=Count("dangky", filter=Q(dangky__diem_tong_ket__isnull=True)),
        )
        .order_by("-hoc_ky__nam_hoc", "hoc_ky__loai", "ma_lop")
    )
    hoc_ky_id = request.query_params.get("hoc_ky")
    if hoc_ky_id:
        try:
            queryset = queryset.filter(hoc_ky_id=int(hoc_ky_id))
        except (TypeError, ValueError):
            return Response({"detail": "Mã học kỳ không hợp lệ."}, status=400)

    return Response([{
        "id": lop.id,
        "ma_lop": lop.ma_lop,
        "ma_mon": lop.mon_hoc.ma_mon,
        "ten_mon": lop.mon_hoc.ten_mon,
        "so_tin_chi": lop.mon_hoc.so_tin_chi,
        "hoc_ky_id": lop.hoc_ky_id,
        "hoc_ky_hien_thi": str(lop.hoc_ky),
        "hoc_ky_da_chot": lop.hoc_ky.da_xu_ly_dong,
        "ngay_ket_thuc": lop.hoc_ky.ngay_ket_thuc,
        "thu": lop.thu,
        "ca": lop.ca,
        "ten_phong": lop.phong_hoc.ma_phong if lop.phong_hoc else None,
        "so_sinh_vien": lop.so_sinh_vien,
        "so_chua_nhap_diem": lop.so_chua_nhap_diem,
        "cho_phep_nhap_diem": bool(lop.hoc_ky.da_xu_ly_dong),
    } for lop in queryset])


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def danh_sach_sinh_vien_lop_nhap_diem(request, lop_id):
    """Xem danh sách sinh viên của lớp do chính giảng viên phụ trách."""
    user = request.user
    if not hasattr(user, "giangvien"):
        return Response({"detail": "Tài khoản này chưa được gắn với hồ sơ giảng viên."}, status=403)

    lop = get_object_or_404(
        LopHocPhan.objects.select_related("hoc_ky", "mon_hoc", "giang_vien"),
        pk=lop_id, giang_vien=user.giangvien, da_huy=False,
    )
    danh_sach = DangKy.objects.filter(lop_hoc_phan=lop).select_related("sinh_vien").order_by("sinh_vien__mssv")
    return Response({
        "lop": {
            "id": lop.id,
            "ma_lop": lop.ma_lop,
            "ma_mon": lop.mon_hoc.ma_mon,
            "ten_mon": lop.mon_hoc.ten_mon,
            "so_tin_chi": lop.mon_hoc.so_tin_chi,
            "hoc_ky_id": lop.hoc_ky_id,
            "hoc_ky_hien_thi": str(lop.hoc_ky) if lop.hoc_ky else "Chưa xếp học kỳ",
            "hoc_ky_da_chot": bool(lop.hoc_ky and lop.hoc_ky.da_xu_ly_dong),
            "cho_phep_nhap_diem": bool(lop.hoc_ky and lop.hoc_ky.da_xu_ly_dong),
            "thu": lop.thu,
            "ca": lop.ca,
        },
        "danh_sach": [{
            "id": dk.id,
            "mssv": dk.sinh_vien.mssv,
            "ho_ten": dk.sinh_vien.ho_ten,
            "diem_tong_ket": _diem_number(dk.diem_tong_ket),
            "da_dat": dk.da_dat,
        } for dk in danh_sach],
    })


@api_view(["PATCH"])
@permission_classes([permissions.IsAuthenticated])
@transaction.atomic
def cap_nhat_diem_lop_dang_ky(request, dang_ky_id):
    """Giảng viên nhập điểm tổng kết cho sinh viên thuộc lớp mình phụ trách."""
    user = request.user
    if not hasattr(user, "giangvien"):
        return Response({"detail": "Chỉ giảng viên được phân công mới có quyền nhập điểm."}, status=403)

    dk = get_object_or_404(
        # Chỉ khóa hàng DangKy. PostgreSQL không cho FOR UPDATE khóa các phía
        # nullable của LEFT OUTER JOIN do select_related tạo ra (ví dụ hoc_ky/giang_vien).
        DangKy.objects.select_for_update(of=("self",)).select_related(
            "sinh_vien", "lop_hoc_phan__mon_hoc", "lop_hoc_phan__hoc_ky", "lop_hoc_phan__giang_vien"
        ),
        pk=dang_ky_id,
        lop_hoc_phan__giang_vien=user.giangvien,
    )
    lop = dk.lop_hoc_phan
    if lop.da_huy:
        return Response({"detail": "Lớp đã bị hủy, không thể nhập điểm."}, status=400)
    if not lop.hoc_ky or not lop.hoc_ky.da_xu_ly_dong:
        return Response({"detail": "Chỉ được nhập điểm sau khi học kỳ đã chốt đăng ký."}, status=400)

    raw_score = request.data.get("diem_tong_ket")
    if raw_score in (None, "") or isinstance(raw_score, bool):
        return Response({"diem_tong_ket": ["Vui lòng nhập điểm tổng kết từ 0 đến 10."]}, status=400)
    try:
        score = Decimal(str(raw_score))
    except (InvalidOperation, TypeError, ValueError):
        return Response({"diem_tong_ket": ["Điểm tổng kết không hợp lệ."]}, status=400)
    if not score.is_finite() or score < Decimal("0") or score > Decimal("10"):
        return Response({"diem_tong_ket": ["Điểm tổng kết phải nằm trong khoảng 0 đến 10."]}, status=400)
    if score != score.quantize(Decimal("0.01")):
        return Response({"diem_tong_ket": ["Điểm chỉ được có tối đa 2 chữ số thập phân."]}, status=400)
    score = score.quantize(Decimal("0.01"))

    da_dat = score > Decimal("4.00")
    dk.diem_tong_ket = score
    dk.da_dat = da_dat
    dk.save(update_fields=["diem_tong_ket", "da_dat"])

    # Đồng bộ hồ sơ lịch sử để sinh viên xem kết quả theo học kỳ mà không phải nhập lại.
    history = LichSuHocTap.objects.filter(
        sinh_vien=dk.sinh_vien, mon_hoc=lop.mon_hoc, lop_hoc_phan=lop,
    ).order_by("-ngay_cap_nhat", "-id").first()
    if history is None:
        history = LichSuHocTap(
            sinh_vien=dk.sinh_vien, mon_hoc=lop.mon_hoc, lop_hoc_phan=lop,
        )
    history.hoc_ky = lop.hoc_ky
    history.diem_tong_ket = score
    history.da_dat = da_dat
    history.nguon = "ket_qua_lop"
    history.save()

    return Response({
        "id": dk.id,
        "diem_tong_ket": str(score),
        "da_dat": da_dat,
        "ket_qua": "Đạt" if da_dat else "Rớt",
    })


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
@transaction.atomic
def cap_nhat_diem_lop_hang_loat(request, lop_id):
    """
    Giảng viên lưu điểm nhiều sinh viên thuộc lớp mình phụ trách.
    Toàn bộ điểm được lưu hoặc rollback nếu có lỗi.
    """

    user = request.user

    if not hasattr(user, "giangvien"):
        return Response({
            "detail": "Chỉ giảng viên được phân công mới có quyền nhập điểm."
        }, status=403)

    # Kiểm tra quyền giảng viên và khóa lớp trong giao dịch.
    lop = get_object_or_404(
        LopHocPhan.objects.select_for_update(of=("self",)).select_related(
            "hoc_ky", "mon_hoc", "giang_vien"
        ),
        pk=lop_id,
        giang_vien=user.giangvien,
    )

    if lop.da_huy:
        raise ValidationError("Lớp đã bị hủy, không thể nhập điểm.")

    if not lop.hoc_ky or not lop.hoc_ky.da_xu_ly_dong:
        raise ValidationError(
            "Chỉ được nhập điểm sau khi học kỳ đã chốt đăng ký."
        )

    danh_sach = request.data.get("danh_sach")

    if not isinstance(danh_sach, list) or not danh_sach:
        raise ValidationError({
            "danh_sach": "Vui lòng cung cấp danh sách điểm."
        })

    if len(danh_sach) > 500:
        raise ValidationError(
            "Mỗi lần chỉ được lưu tối đa 500 sinh viên."
        )

    ids = []

    for index, item in enumerate(danh_sach, start=1):
        if not isinstance(item, dict):
            raise ValidationError({
                "dong": index,
                "detail": "Dữ liệu không hợp lệ."
            })

        raw_id = item.get("dang_ky_id")

        if isinstance(raw_id, bool):
            raise ValidationError({
                "dong": index,
                "detail": "Mã đăng ký không hợp lệ."
            })

        try:
            ids.append(int(raw_id))
        except (TypeError, ValueError):
            raise ValidationError({
                "dong": index,
                "detail": "Mã đăng ký không hợp lệ."
            })

    if len(ids) != len(set(ids)):
        raise ValidationError(
            "Danh sách có mã đăng ký bị trùng."
        )

    # Chỉ lấy đăng ký thuộc đúng lớp và khóa các bản ghi cần cập nhật.
    cac_dang_ky = list(
        DangKy.objects.select_for_update(of=("self",))
        .select_related("sinh_vien")
        .filter(
            lop_hoc_phan=lop,
            id__in=ids,
        )
    )

    dang_ky_map = {
        dk.id: dk for dk in cac_dang_ky
    }

    if len(dang_ky_map) != len(ids):
        raise ValidationError(
            "Có sinh viên không thuộc lớp học phần này."
        )

    # Kiểm tra toàn bộ điểm trước khi cập nhật database.
    cac_diem = []

    for index, item in enumerate(danh_sach, start=1):
        dk = dang_ky_map[int(item["dang_ky_id"])]
        raw_score = item.get("diem_tong_ket")

        if raw_score is None or raw_score == "" or isinstance(raw_score, bool):
            raise ValidationError({
                "dong": index,
                "detail": "Vui lòng nhập điểm tổng kết."
            })

        try:
            score = Decimal(str(raw_score))
        except (InvalidOperation, TypeError, ValueError):
            raise ValidationError({
                "dong": index,
                "detail": "Điểm không hợp lệ."
            })

        if (
            not score.is_finite()
            or score < Decimal("0")
            or score > Decimal("10")
        ):
            raise ValidationError({
                "dong": index,
                "detail": "Điểm phải nằm trong khoảng 0 đến 10."
            })

        if score != score.quantize(Decimal("0.01")):
            raise ValidationError({
                "dong": index,
                "detail": "Điểm chỉ được có tối đa 2 chữ số thập phân."
            })

        cac_diem.append((
            dk,
            score.quantize(Decimal("0.01"))
        ))

    ket_qua = []

    # Chỉ lưu khi toàn bộ danh sách đã hợp lệ.
    for dk, score in cac_diem:
        da_dat = score > Decimal("4.00")

        dk.diem_tong_ket = score
        dk.da_dat = da_dat
        dk.save(update_fields=[
            "diem_tong_ket",
            "da_dat",
        ])

        # Đồng bộ lịch sử học tập.
        history = LichSuHocTap.objects.filter(
            sinh_vien=dk.sinh_vien,
            mon_hoc=lop.mon_hoc,
            lop_hoc_phan=lop,
        ).order_by("-ngay_cap_nhat", "-id").first()

        if history is None:
            history = LichSuHocTap(
                sinh_vien=dk.sinh_vien,
                mon_hoc=lop.mon_hoc,
                lop_hoc_phan=lop,
            )

        history.hoc_ky = lop.hoc_ky
        history.diem_tong_ket = score
        history.da_dat = da_dat
        history.nguon = "ket_qua_lop"
        history.save()

        ket_qua.append({
            "id": dk.id,
            "diem_tong_ket": str(score),
            "da_dat": da_dat,
        })

    return Response({
        "detail": "Lưu điểm thành công.",
        "so_luong_da_luu": len(ket_qua),
        "ket_qua": ket_qua,
    })


@api_view(["GET"])
@permission_classes([LaCanBoDaoTao])
def thong_ke_tong_quan(request):
    xu_ly_hoc_ky_qua_han()
    hk = hoc_ky_hien_tai()

    lop_gan_day = []
    if hk:
        for lop in lop_co_si_so().select_related("mon_hoc").filter(hoc_ky=hk, da_huy=False):
            da_dang_ky = lop.so_dang_ky_cache
            if lop.si_so_toi_da and da_dang_ky / lop.si_so_toi_da >= 0.8:
                lop_gan_day.append({
                    "ma_lop": lop.ma_lop,
                    "ten_mon": lop.mon_hoc.ten_mon,
                    "si_so_da_dang_ky": da_dang_ky,
                    "si_so_toi_da": lop.si_so_toi_da,
                })

    return Response({
        "hoc_ky_hien_tai": str(hk) if hk else None,
        "hoc_ky_id": hk.id if hk else None,
        "dang_mo_dang_ky": bool(hk and hk.dang_mo_dang_ky and not hk.da_xu_ly_dong),
        "gio_mo_dang_ky": hk.gio_mo_dang_ky.isoformat() if hk and hk.gio_mo_dang_ky else None,
        "gio_dong_dang_ky": hk.gio_dong_dang_ky.isoformat() if hk and hk.gio_dong_dang_ky else None,
        "tin_chi_toi_da": hk.tin_chi_toi_da if hk else None,
        "cho_phep_cai_thien": hk.cho_phep_cai_thien if hk else None,
        "so_mon_hoc": MonHoc.objects.count(),
        "so_lop_hoc_phan": LopHocPhan.objects.count(),
        "so_giang_vien": GiangVien.objects.count(),
        "so_sinh_vien": SinhVien.objects.count(),
        "so_luot_dang_ky": DangKy.objects.count(),
        "so_luot_dang_ky_hoc_ky": DangKy.objects.filter(lop_hoc_phan__hoc_ky=hk, lop_hoc_phan__da_huy=False).count() if hk else 0,
        "so_lop_hoc_ky": LopHocPhan.objects.filter(hoc_ky=hk, da_huy=False).count() if hk else 0,
        "so_lop_da_huy_hoc_ky": LopHocPhan.objects.filter(hoc_ky=hk, da_huy=True).count() if hk else 0,
        "lop_gan_day": sorted(lop_gan_day, key=lambda x: x["si_so_da_dang_ky"] / x["si_so_toi_da"], reverse=True)[:6],
    })


@api_view(["GET"])
@permission_classes([LaCanBoDaoTao])
def tra_cuu_mon_da_hoc(request):
    mssv = request.query_params.get("mssv", "").strip()
    if not mssv:
        return Response({"detail": "Thiếu tham số mssv."}, status=400)

    try:
        sv = SinhVien.objects.get(mssv=mssv)
    except SinhVien.DoesNotExist:
        return Response({"detail": "Không tìm thấy sinh viên với MSSV này."}, status=404)

    return Response({"sinh_vien": {"mssv": sv.mssv, "ho_ten": sv.ho_ten}, "danh_sach": _ket_qua_lich_su(sv)})


class PhongHocQuanTriViewSet(OptionalAdminPaginationMixin, viewsets.ModelViewSet):
    queryset = PhongHoc.objects.all().order_by("ma_phong")
    serializer_class = PhongHocSerializer
    permission_classes = [LaCanBoDaoTao]
    search_fields = ["ma_phong"]


class MonHocQuanTriViewSet(XoaAnToanMixin, OptionalAdminPaginationMixin, viewsets.ModelViewSet):
    queryset = MonHoc.objects.all().order_by("ma_mon")
    serializer_class = MonHocQuanTriSerializer
    permission_classes = [LaCanBoDaoTao]
    search_fields = ["ma_mon", "ten_mon"]
    thong_bao_bao_ve = "Không thể xóa môn học đã có lớp học phần. Hãy xóa các lớp học phần của môn này trước (chỉ xóa được lớp chưa có sinh viên đăng ký)."
class MonTienQuyetQuanTriViewSet(
    OptionalAdminPaginationMixin,
    viewsets.ModelViewSet,
):
    serializer_class = MonTienQuyetSerializer
    permission_classes = [LaCanBoDaoTao]

    search_fields = [
        "mon_hoc__ma_mon",
        "mon_hoc__ten_mon",
        "mon_tien_quyet__ma_mon",
        "mon_tien_quyet__ten_mon",
    ]

    def get_queryset(self):
        return MonTienQuyet.objects.select_related(
            "mon_hoc",
            "mon_tien_quyet",
        ).order_by(
            "mon_hoc__ma_mon",
            "mon_tien_quyet__ma_mon",
        )

class LopHocPhanQuanTriViewSet(XoaAnToanMixin, OptionalAdminPaginationMixin, viewsets.ModelViewSet):
    serializer_class = LopHocPhanQuanTriSerializer
    permission_classes = [LaCanBoDaoTao]
    thong_bao_bao_ve = "Không thể xóa lớp đã có sinh viên đăng ký. Hãy hủy lớp (đặt trạng thái hủy) thay vì xóa."
    search_fields = ["ma_lop", "mon_hoc__ma_mon", "mon_hoc__ten_mon", "giang_vien__ho_ten", "hoc_ky__nam_hoc"]

    def get_queryset(self):
        qs = lop_co_si_so().select_related("mon_hoc", "hoc_ky").order_by("-hoc_ky__nam_hoc", "-hoc_ky__loai", "ma_lop")
        hoc_ky_id = self.request.query_params.get("hoc_ky")
        if hoc_ky_id:
            try:
                qs = qs.filter(hoc_ky_id=int(hoc_ky_id))
            except (TypeError, ValueError):
                return qs.none()
        return qs

    def list(self, request, *args, **kwargs):
        xu_ly_hoc_ky_qua_han()
        return super().list(request, *args, **kwargs)

    def perform_update(self, serializer):
        instance = serializer.instance
        if instance and "hoc_ky" in serializer.validated_data and serializer.validated_data["hoc_ky"].pk != instance.hoc_ky_id:
            raise ValidationError({"hoc_ky": "Không chuyển lớp cũ sang học kỳ khác. Dùng chức năng Sao chép sang học kỳ mới."})
        serializer.save()

    def perform_destroy(self, instance):
        if DangKy.objects.filter(lop_hoc_phan=instance).exists() or LichSuHocTap.objects.filter(lop_hoc_phan=instance).exists():
            raise ValidationError("Không xóa lớp đã có đăng ký hoặc lịch sử học tập. Hãy để lớp ở trạng thái đã hủy/đã đóng để giữ dữ liệu lịch sử.")
        super().perform_destroy(instance)

    @action(detail=False, methods=["post"], url_path="hang-loat")
    def hang_loat(self, request):

        hoc_ky_id = request.data.get("hoc_ky")
        danh_sach = request.data.get("lop_hoc_phan")

        if not isinstance(danh_sach, list) or not 1 <= len(danh_sach) <= 5:
            raise ValidationError({
                "lop_hoc_phan": "Mỗi lần phải tạo từ 1 đến 5 lớp."
            })

        try:
            hoc_ky = HocKy.objects.get(pk=int(hoc_ky_id))
        except (HocKy.DoesNotExist, TypeError, ValueError):
            raise ValidationError({"hoc_ky": "Học kỳ không hợp lệ."})

        now = timezone.now()

        if hoc_ky.da_xu_ly_dong or (
            hoc_ky.gio_dong_dang_ky
            and hoc_ky.gio_dong_dang_ky <= now
        ):
            raise ValidationError({
                "hoc_ky": "Học kỳ đã chốt hoặc hết hạn đăng ký."
            })

        da_tao = []
        bo_dem = {}

        with transaction.atomic():
            HocKy.objects.select_for_update().get(pk=hoc_ky.pk)

            for index, item in enumerate(danh_sach, start=1):
                if not isinstance(item, dict):
                    raise ValidationError({
                        "dong": index,
                        "detail": "Thông tin lớp không hợp lệ."
                    })

                try:
                    mon = MonHoc.objects.get(
                        pk=int(item.get("mon_hoc"))
                    )
                except (MonHoc.DoesNotExist, TypeError, ValueError):
                    raise ValidationError({
                        "dong": index,
                        "mon_hoc": "Môn học không hợp lệ."
                    })

                ma_mon = re.sub(
                    r"[^A-Za-z0-9]+",
                    "",
                    mon.ma_mon
                ).upper()

                prefix = f"LHP-{ma_mon}-"

                if ma_mon not in bo_dem:
                    ma_cu = LopHocPhan.objects.filter(
                        ma_lop__startswith=prefix
                    ).values_list("ma_lop", flat=True)

                    so_thu_tu = []

                    for ma in ma_cu:
                        hau_to = ma[len(prefix):]

                        if hau_to.isdigit():
                            so_thu_tu.append(int(hau_to))

                    bo_dem[ma_mon] = (
                        max(so_thu_tu, default=0) + 1
                    )

                ma_lop = (
                    f"{prefix}{bo_dem[ma_mon]:02d}"
                )

                payload = {
                    **item,
                    "ma_lop": ma_lop,
                    "hoc_ky": hoc_ky.pk,
                    "mon_hoc": mon.pk,
                    "da_huy": False,
                }

                serializer = self.get_serializer(data=payload)

                try:
                    serializer.is_valid(raise_exception=True)
                except ValidationError as exc:
                    raise ValidationError({
                        "dong": index,
                        "ma_lop_du_kien": ma_lop,
                        "loi": exc.detail,
                    })

                lop_moi = serializer.save()
                da_tao.append(lop_moi)

                bo_dem[ma_mon] += 1

        return Response(
            self.get_serializer(da_tao, many=True).data,
            status=201
        )

    @action(detail=True, methods=["post"], url_path="sao-chep-sang-hoc-ky")
    def sao_chep_sang_hoc_ky(self, request, pk=None):
        """Tạo bản ghi lớp mới ở học kỳ khác, không sao chép sinh viên/đăng ký/kết quả."""
        xu_ly_hoc_ky_qua_han()
        nguon = self.get_object()
        hoc_ky_moi_id = request.data.get("hoc_ky")
        ma_lop_moi = str(request.data.get("ma_lop", "")).strip()
        if not hoc_ky_moi_id or not ma_lop_moi:
            raise ValidationError({"detail": "Cần chọn học kỳ đích và nhập mã lớp mới."})
        try:
            hoc_ky_moi = HocKy.objects.get(pk=int(hoc_ky_moi_id))
        except (HocKy.DoesNotExist, TypeError, ValueError):
            raise ValidationError({"hoc_ky": "Học kỳ đích không hợp lệ."})
        if hoc_ky_moi.pk == nguon.hoc_ky_id:
            raise ValidationError({"hoc_ky": "Học kỳ đích phải khác học kỳ của lớp nguồn."})
        if hoc_ky_moi.da_xu_ly_dong or (hoc_ky_moi.gio_dong_dang_ky and hoc_ky_moi.gio_dong_dang_ky <= timezone.now()):
            raise ValidationError({"hoc_ky": "Không thể sao chép vào học kỳ đã chốt/đã hết hạn đăng ký."})
        payload = {
            "ma_lop": ma_lop_moi,
            "hoc_ky": hoc_ky_moi.pk,
            "mon_hoc": nguon.mon_hoc_id,
            "giang_vien": nguon.giang_vien_id,
            "phong_hoc": nguon.phong_hoc_id,
            "thu": nguon.thu,
            "ca": nguon.ca,
            "si_so_toi_da": nguon.si_so_toi_da,
            "si_so_toi_thieu": nguon.si_so_toi_thieu,
            "da_huy": False,
        }
        with transaction.atomic():
            hoc_ky_khoa = HocKy.objects.select_for_update().get(pk=hoc_ky_moi.pk)
            if hoc_ky_khoa.da_xu_ly_dong:
                raise ValidationError({"hoc_ky": "Học kỳ đích vừa được chốt; hãy chọn học kỳ khác."})
            serializer = self.get_serializer(data=payload)
            serializer.is_valid(raise_exception=True)
            lop_moi = serializer.save(da_huy=False)
        return Response(self.get_serializer(lop_moi).data, status=201)



class HocKyQuanTriViewSet(XoaAnToanMixin, OptionalAdminPaginationMixin, viewsets.ModelViewSet):
    queryset = HocKy.objects.all()
    serializer_class = HocKySerializer
    permission_classes = [LaCanBoDaoTao]
    thong_bao_bao_ve = "Không thể xóa học kỳ đã có lớp học phần."
    search_fields = ["nam_hoc"]

    def list(self, request, *args, **kwargs):
        xu_ly_hoc_ky_qua_han()
        return super().list(request, *args, **kwargs)

    def perform_create(self, serializer):
        with transaction.atomic():
            instance = serializer.save()
            self._dam_bao_chi_mot_hoc_ky_mo(instance)

    def perform_update(self, serializer):
        with transaction.atomic():
            instance = serializer.save()
            self._dam_bao_chi_mot_hoc_ky_mo(instance)

    def _dam_bao_chi_mot_hoc_ky_mo(self, instance):
        if instance.dang_mo_dang_ky:
            HocKy.objects.exclude(
                id=instance.id
            ).filter(
                dang_mo_dang_ky=True
            ).update(
                dang_mo_dang_ky=False
            )



class DangKyQuanTriViewSet(OptionalAdminPaginationMixin, viewsets.ModelViewSet):

    http_method_names = ["get", "delete", "head", "options"]
    serializer_class = DangKyQuanTriSerializer
    permission_classes = [LaCanBoDaoTao]

    search_fields = [
        "sinh_vien__mssv",
        "sinh_vien__ho_ten",
        "lop_hoc_phan__ma_lop",
        "lop_hoc_phan__mon_hoc__ma_mon",
        "lop_hoc_phan__mon_hoc__ten_mon",
    ]

    def _base_queryset(self):
        qs = DangKy.objects.select_related(
            "sinh_vien"
        ).prefetch_related(
            Prefetch(
                "lop_hoc_phan",
                queryset=lop_co_si_so().select_related(
                    "mon_hoc",
                    "giang_vien",
                    "phong_hoc",
                    "hoc_ky",
                ),
            )
        ).order_by(
            "lop_hoc_phan__ma_lop",
            "sinh_vien__mssv",
            "pk",
        )

        hoc_ky_id = self.request.query_params.get("hoc_ky")

        if hoc_ky_id:
            try:
                hoc_ky_id = int(hoc_ky_id)
                if not HocKy.objects.filter(pk=hoc_ky_id).exists():
                    return qs.none()
            except (TypeError, ValueError):
                return qs.none()

            qs = qs.filter(lop_hoc_phan__hoc_ky_id=hoc_ky_id)

        da_dat = self.request.query_params.get("da_dat")

        if da_dat == "dat":
            qs = qs.filter(da_dat=True)
        elif da_dat == "rot":
            qs = qs.filter(da_dat=False)
        elif da_dat == "cho":
            qs = qs.filter(da_dat__isnull=True)

        return qs

    def get_queryset(self):
        return self._base_queryset()

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        if instance.diem_tong_ket is not None or instance.da_dat is not None:
            return Response(
                {
                    "detail": (
                        "Không thể xóa đăng ký đã có kết quả học tập."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=["get"], url_path="thong-ke")
    def thong_ke(self, request):
        from django.db.models import Count, Q

        data = self._base_queryset().aggregate(
            tong=Count("pk"),
            dat=Count("pk", filter=Q(da_dat=True)),
            rot=Count("pk", filter=Q(da_dat=False)),
            cho=Count("pk", filter=Q(da_dat__isnull=True)),
        )

        return Response(data)




class GiangVienQuanTriViewSet(XoaKemTaiKhoanMixin, OptionalAdminPaginationMixin, viewsets.ModelViewSet):
    queryset = GiangVien.objects.all()
    serializer_class = GiangVienQuanTriSerializer
    search_fields = ["ma_gv", "ho_ten"]
    queryset = GiangVien.objects.all().order_by("ma_gv")

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [LaQuanTriHoacCanBoDaoTao()]
        return [LaQuanTriVien()]



class SinhVienQuanTriViewSet(
    XoaKemTaiKhoanMixin,
    OptionalAdminPaginationMixin,
    viewsets.ModelViewSet
):
    queryset = SinhVien.objects.all().order_by("mssv")
    serializer_class = SinhVienQuanTriSerializer
    permission_classes = [LaQuanTriVien]
    search_fields = ["mssv", "ho_ten"]

    @action(detail=False, methods=["post"], url_path="hang-loat")
    def hang_loat(self, request):
        """
        Tạo đồng thời hồ sơ và tài khoản cho tối đa 500 sinh viên.
        Username = MSSV.
        Mật khẩu khởi tạo riêng, không bắt buộc đổi.
        """

        danh_sach = request.data.get("sinh_vien")

        if not isinstance(danh_sach, list) or not danh_sach:
            raise ValidationError({
                "sinh_vien": "Vui lòng gửi danh sách sinh viên hợp lệ."
            })

        if len(danh_sach) > 500:
            raise ValidationError({
                "sinh_vien": "Mỗi lần chỉ được thêm tối đa 500 sinh viên."
            })

        da_kiem_tra = []
        mssv_da_gap = set()

        for index, item in enumerate(danh_sach, start=1):
            if not isinstance(item, dict):
                raise ValidationError({
                    "sinh_vien": f"Dòng {index} không hợp lệ."
                })

            mssv = str(item.get("mssv") or "").strip()
            ho_ten = str(item.get("ho_ten") or "").strip()

            if not mssv or not ho_ten:
                raise ValidationError({
                    "sinh_vien": f"Dòng {index}: cần có MSSV và họ tên."
                })

            if len(mssv) > 20:
                raise ValidationError({
                    "sinh_vien": f"MSSV tại dòng {index} vượt quá 20 ký tự."
                })

            if len(ho_ten) > 255:
                raise ValidationError({
                    "sinh_vien": f"Họ tên tại dòng {index} vượt quá 255 ký tự."
                })

            if mssv in mssv_da_gap:
                raise ValidationError({
                    "sinh_vien": f"MSSV {mssv} xuất hiện nhiều lần."
                })

            mssv_da_gap.add(mssv)
            da_kiem_tra.append({
                "mssv": mssv,
                "ho_ten": ho_ten,
            })

        ds_mssv = [item["mssv"] for item in da_kiem_tra]

        trung_mssv = list(
            SinhVien.objects.filter(
                mssv__in=ds_mssv
            ).values_list("mssv", flat=True)
        )

        if trung_mssv:
            raise ValidationError({
                "mssv_trung": trung_mssv,
                "detail": "Một số MSSV đã tồn tại. Không có dữ liệu nào được tạo."
            })

        trung_username = list(
            User.objects.filter(
                username__in=ds_mssv
            ).values_list("username", flat=True)
        )

        if trung_username:
            raise ValidationError({
                "username_trung": trung_username,
                "detail": "Một số MSSV đã được sử dụng làm tên đăng nhập."
            })

        tai_khoan_da_tao = []

        with transaction.atomic():
            for item in da_kiem_tra:
                mssv = item["mssv"]

                mat_khau = get_random_string(
                    15,
                    allowed_chars="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
                )

                sinh_vien = SinhVien.objects.create(
                    mssv=mssv,
                    ho_ten=item["ho_ten"],
                )

                user = User.objects.create_user(
                    username=mssv,
                    password=mat_khau,
                )

                sinh_vien.user = user
                sinh_vien.save(update_fields=["user"])

                tai_khoan_da_tao.append({
                    "mssv": mssv,
                    "ho_ten": item["ho_ten"],
                    "username": mssv,
                    "mat_khau_khoi_tao": mat_khau,
                })

        return Response({
            "detail": "Tạo sinh viên và tài khoản thành công.",
            "so_luong_tao": len(tai_khoan_da_tao),
            "tai_khoan": tai_khoan_da_tao,
        }, status=201)


class CanBoDaoTaoQuanTriViewSet(XoaKemTaiKhoanMixin, OptionalAdminPaginationMixin, viewsets.ModelViewSet):
    queryset = CanBoDaoTao.objects.all()
    serializer_class = CanBoDaoTaoQuanTriSerializer
    permission_classes = [LaQuanTriVien]
    search_fields = ["ma_cb", "ho_ten"]
    queryset = CanBoDaoTao.objects.all().order_by("ma_cb")


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def doi_mat_khau(request):
    mat_khau_cu = request.data.get("mat_khau_cu", "")
    mat_khau_moi = request.data.get("mat_khau_moi", "")
    user = request.user

    if not user.check_password(mat_khau_cu):
        raise ValidationError("Mật khẩu hiện tại không đúng.")
    if len(mat_khau_moi) < 6:
        raise ValidationError("Mật khẩu mới phải có ít nhất 6 ký tự.")

    user.set_password(mat_khau_moi)
    user.save()
    return Response({"detail": "Đổi mật khẩu thành công."})