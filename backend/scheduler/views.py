from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.db.models import Count

from academic.models import MonHoc, HocKy, LopHocPhan, DangKy, MonTienQuyet
from academic.views import (
    xu_ly_hoc_ky_qua_han, tinh_trang_thai_hoc, _ket_qua_lich_su,
)
from .cp_sat_solver import tim_to_hop_toi_uu


def _tu_choi(chi_tiet):
    return Response({"trang_thai": "INFEASIBLE", "ket_qua": None, "cac_phuong_an": [], "chi_tiet": chi_tiet})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def goi_y_thoi_khoa_bieu(request):
    """
    Body: {"ma_mon_list": ["CS101"], "o_khong_muon": [{"thu": 3, "ca": 2}], "uu_tien_buoi": "sang"|"chieu"|null}
    """
    xu_ly_hoc_ky_qua_han()

    user = request.user
    if not hasattr(user, "sinhvien"):
        # Không dùng trạng thái INFEASIBLE (HTTP 200) cho lỗi phân quyền;
        # đây là lỗi quyền truy cập, không phải kết quả của mô hình CP-SAT.
        return Response({"detail": "Chỉ tài khoản sinh viên mới dùng được chức năng này."}, status=403)

    hoc_ky = HocKy.objects.filter(dang_mo_dang_ky=True).first()
    if not hoc_ky:
        return _tu_choi("Hiện không có học kỳ nào đang mở đăng ký.")

    ma_mon_list = request.data.get("ma_mon_list", [])
    if not isinstance(ma_mon_list, list):
        return _tu_choi("ma_mon_list phải là danh sách mã môn học.")
    # Chuẩn hóa đầu vào để không vô tình bắt CP-SAT chọn hai lớp cho cùng một môn.
    ma_mon_list = list(dict.fromkeys(str(m).strip() for m in ma_mon_list if str(m).strip()))
    if not ma_mon_list:
        return _tu_choi("Hãy chọn ít nhất một môn học trước khi tạo thời khóa biểu.")
    trang_thai_map = tinh_trang_thai_hoc(user)
    mon_cho_diem = {r["mon_hoc"] for r in _ket_qua_lich_su(user.sinhvien) if r["da_dat"] is None}
    mon_da_dat = {mon_id for mon_id, tt in trang_thai_map.items() if tt == "cai_thien"}
    loi_tien_quyet = []
    raw_o_khong_muon = request.data.get("o_khong_muon", [])
    if not isinstance(raw_o_khong_muon, list) or any(not isinstance(o, dict) for o in raw_o_khong_muon):
        return _tu_choi("o_khong_muon phải là danh sách các cặp thứ/ca.")
    try:
        o_khong_muon = {(int(o.get("thu")), int(o.get("ca"))) for o in raw_o_khong_muon}
    except (TypeError, ValueError):
        return _tu_choi("Thứ và ca trong khung giờ loại trừ phải là số hợp lệ.")
    if any(thu not in range(2, 7) or ca not in range(1, 5) for thu, ca in o_khong_muon):
        return _tu_choi("Chỉ hỗ trợ khung giờ từ Thứ 2 đến Thứ 6, ca 1 đến ca 4.")
    uu_tien_buoi = request.data.get("uu_tien_buoi") or None
    if uu_tien_buoi not in (None, "sang", "chieu"):
        return _tu_choi("uu_tien_buoi chỉ nhận 'sang', 'chieu' hoặc null.")

    # Các lớp sinh viên ĐÃ đăng ký trong học kỳ này: giữ nguyên, phương án mới phải né
    da_dang_ky = list(
        DangKy.objects.filter(
            sinh_vien=user.sinhvien, lop_hoc_phan__hoc_ky=hoc_ky, lop_hoc_phan__da_huy=False
        ).select_related("lop_hoc_phan__mon_hoc")
    )
    o_da_ban = {(dk.lop_hoc_phan.thu, dk.lop_hoc_phan.ca) for dk in da_dang_ky}
    mon_da_dang_ky = {dk.lop_hoc_phan.mon_hoc.ma_mon for dk in da_dang_ky}
    tin_chi_da_dung = sum(dk.lop_hoc_phan.mon_hoc.so_tin_chi for dk in da_dang_ky)
    o_loai_tru = o_khong_muon | o_da_ban

    danh_sach_mon, mon_het_lop, tin_chi_can = [], [], 0
    mon_da_dat_khong_duoc_hoc_lai = []
    mon_dang_cho_ket_qua = []
    ma_mon_khong_ton_tai = []
    mon_da_dang_ky_bi_chon = []
    for ma_mon in ma_mon_list:
        if ma_mon in mon_da_dang_ky:
            mon_da_dang_ky_bi_chon.append(ma_mon)
            continue
        mon = MonHoc.objects.filter(ma_mon=ma_mon).first()
        if not mon:
            ma_mon_khong_ton_tai.append(ma_mon)
            continue
        if trang_thai_map.get(mon.id) == "cai_thien" and not hoc_ky.cho_phep_cai_thien:
            mon_da_dat_khong_duoc_hoc_lai.append(mon.ten_mon)
            continue
        if mon.id in mon_cho_diem:
            mon_dang_cho_ket_qua.append(mon.ten_mon)
            continue
        con_thieu = MonTienQuyet.objects.filter(mon_hoc=mon).exclude(
            mon_tien_quyet_id__in=mon_da_dat
        ).values_list("mon_tien_quyet__ten_mon", flat=True)
        if con_thieu:
            loi_tien_quyet.append(f"{mon.ten_mon} (cần hoàn thành: {', '.join(con_thieu)})")
            continue
        cac_lop = [
            {"id": lop.id, "ma_lop": lop.ma_lop, "ma_mon": mon.ma_mon, "ten_mon": mon.ten_mon, "so_tin_chi": mon.so_tin_chi, "thu": lop.thu, "ca": lop.ca}
            for lop in LopHocPhan.objects.filter(
                mon_hoc=mon, hoc_ky=hoc_ky, da_huy=False, thu__gte=2, thu__lte=6
            ).annotate(so_dang_ky_cache=Count("dangky")).order_by("ma_lop")
            if lop.con_cho_trong and (lop.thu, lop.ca) not in o_loai_tru
        ]
        if not cac_lop:
            mon_het_lop.append(mon.ten_mon)
            continue
        danh_sach_mon.append({"ma_mon": mon.ma_mon, "cac_lop": cac_lop})
        tin_chi_can += mon.so_tin_chi

    if ma_mon_khong_ton_tai:
        return _tu_choi("Không tìm thấy mã môn học: " + ", ".join(ma_mon_khong_ton_tai))
    if mon_da_dang_ky_bi_chon:
        return _tu_choi("Các môn sau đã được đăng ký trong học kỳ này; hãy bỏ khỏi danh sách gợi ý: " + ", ".join(mon_da_dang_ky_bi_chon))
    if mon_da_dat_khong_duoc_hoc_lai:
        return _tu_choi("Học kỳ hiện tại không cho phép học cải thiện các môn đã đạt: " + ", ".join(mon_da_dat_khong_duoc_hoc_lai))
    if mon_dang_cho_ket_qua:
        return _tu_choi("Chưa thể gợi ý các môn đang chờ cập nhật kết quả: " + ", ".join(mon_dang_cho_ket_qua))
    if loi_tien_quyet:
        return _tu_choi("Chưa đủ điều kiện tiên quyết: " + "; ".join(loi_tien_quyet))
    if mon_het_lop:
        return _tu_choi(
            "Các môn sau không còn lớp phù hợp từ Thứ 2 đến Thứ 6 (hết chỗ, trùng lớp bạn đã đăng ký "
            "hoặc nằm trong khung giờ bạn loại trừ): " + ", ".join(mon_het_lop)
        )
    if not danh_sach_mon:
        return _tu_choi("Các môn đã chọn đều đã được đăng ký trong học kỳ này.")
    if tin_chi_da_dung + tin_chi_can > hoc_ky.tin_chi_toi_da:
        return _tu_choi(
            f"Vượt giới hạn {hoc_ky.tin_chi_toi_da} tín chỉ/học kỳ "
            f"(đã đăng ký {tin_chi_da_dung}, đang chọn thêm {tin_chi_can})."
        )

    return Response(tim_to_hop_toi_uu(danh_sach_mon, uu_tien_buoi=uu_tien_buoi))