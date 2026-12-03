"""Tối ưu thời khóa biểu cá nhân bằng Google OR-Tools CP-SAT.

Ràng buộc cứng:
- Mỗi môn đã chọn phải có đúng một lớp học phần.
- Sinh viên không thể học hai lớp trong cùng ô (thứ, ca).

Hàm mục tiêu được tối ưu theo thứ tự ưu tiên (lexicographic):
1) Ít ngày phải đến trường nhất.
2) Ít ca trống giữa các ca học nhất.
3) Ít lớp nằm ngoài buổi học được ưu tiên nhất.

Các trọng số được tính theo số môn để một tiêu chí ưu tiên cao hơn luôn lấn át
mọi kết hợp của các tiêu chí ưu tiên thấp hơn. Phương án chỉ xét lịch từ Thứ 2 đến Thứ 6. Hàm trả về các phương án khác nhau,
điểm số và chỉ số giải thích để giao diện có thể so sánh kết quả.
"""
import time
from collections import defaultdict

from ortools.sat.python import cp_model

CAC_CA = [1, 2, 3, 4]
SANG = (1, 2)
CHIEU = (3, 4)
SO_NGAY_TOI_DA = 5
SO_KHOANG_TRONG_TOI_DA_MOI_NGAY = 2
THOI_GIAN_TOI_DA_MOI_LAN = 3.0  # ngân sách tổng cho tối đa K phương án
SO_PHUONG_AN_TOI_DA = 5


def _ket_qua_loi(trang_thai, chi_tiet, thoi_gian=0.0):
    return {
        "trang_thai": trang_thai,
        "ket_qua": None,
        "cac_phuong_an": [],
        "thoi_gian": round(max(0.0, thoi_gian), 4),
        "chi_tiet": chi_tiet,
        "so_phuong_an_tim_duoc": 0,
    }


def _thong_ke(lop_chon, uu_tien_buoi=None):
    """Tính các chỉ số từ kết quả thực tế, không lấy suy đoán từ hàm mục tiêu."""
    theo_ngay = defaultdict(list)
    for lop in lop_chon.values():
        theo_ngay[lop["thu"]].append(lop["ca"])

    so_khoang_trong = 0
    for cac_ca in theo_ngay.values():
        cac_ca.sort()
        so_khoang_trong += sum(b - a - 1 for a, b in zip(cac_ca, cac_ca[1:]))

    # None = người dùng không chọn buổi ưu tiên; tránh hiển thị sai thành "0 ca ngoài ưu tiên".
    so_ca_khong_uu_tien = None
    if uu_tien_buoi == "sang":
        so_ca_khong_uu_tien = sum(lop["ca"] in CHIEU for lop in lop_chon.values())
    elif uu_tien_buoi == "chieu":
        so_ca_khong_uu_tien = sum(lop["ca"] in SANG for lop in lop_chon.values())

    return len(theo_ngay), so_khoang_trong, so_ca_khong_uu_tien


def _trong_so_muc_tieu(so_mon):
    """Chọn trọng số để tối ưu đúng thứ tự ưu tiên, không phải xấp xỉ bằng số tùy ý."""
    max_phat_buoi = max(0, so_mon)
    trong_so_khoang_trong = max_phat_buoi + 1
    max_phat_cap_thap = (
        SO_NGAY_TOI_DA * SO_KHOANG_TRONG_TOI_DA_MOI_NGAY * trong_so_khoang_trong
        + max_phat_buoi
    )
    trong_so_ngay = max_phat_cap_thap + 1
    return {
        "ngay": trong_so_ngay,
        "khoang_trong": trong_so_khoang_trong,
        "ca_khong_uu_tien": 1,
    }


def tim_to_hop_toi_uu(danh_sach_mon, uu_tien_buoi=None, so_phuong_an=3):
    """Tìm phương án xếp lớp khả thi và tối ưu.

    Args:
        danh_sach_mon: [{"ma_mon": "CS101", "cac_lop": [{"id", "ma_lop", "thu", "ca"}, ...]}, ...]
        uu_tien_buoi: "sang" | "chieu" | None.
        so_phuong_an: số phương án khác nhau muốn lấy (tối đa SO_PHUONG_AN_TOI_DA).
    """
    bat_dau = time.perf_counter()
    if not isinstance(danh_sach_mon, list) or not danh_sach_mon:
        return _ket_qua_loi("INVALID_INPUT", "Hãy truyền vào danh sách có ít nhất một môn học.")
    if uu_tien_buoi not in (None, "sang", "chieu"):
        return _ket_qua_loi("INVALID_INPUT", "uu_tien_buoi chỉ nhận 'sang', 'chieu' hoặc null.")
    try:
        so_phuong_an = max(1, min(int(so_phuong_an), SO_PHUONG_AN_TOI_DA))
    except (TypeError, ValueError):
        so_phuong_an = 3

    ma_mon_da_gap = set()
    for mon in danh_sach_mon:
        if not isinstance(mon, dict) or not str(mon.get("ma_mon", "")).strip():
            return _ket_qua_loi("INVALID_INPUT", "Mỗi môn phải có ma_mon hợp lệ.")
        ma_mon = str(mon["ma_mon"]).strip()
        if ma_mon in ma_mon_da_gap:
            return _ket_qua_loi("INVALID_INPUT", f"Mã môn {ma_mon} bị lặp trong đầu vào.")
        ma_mon_da_gap.add(ma_mon)
        cac_lop = mon.get("cac_lop")
        if not isinstance(cac_lop, list) or not cac_lop:
            return _ket_qua_loi(
                "INFEASIBLE", f"Môn {ma_mon} không có lớp học phần khả dụng trong đầu vào."
            )
        for lop in cac_lop:
            if not isinstance(lop, dict):
                return _ket_qua_loi("INVALID_INPUT", f"Dữ liệu lớp của môn {ma_mon} không hợp lệ.")
            try:
                thu, ca = int(lop["thu"]), int(lop["ca"])
            except (KeyError, TypeError, ValueError):
                return _ket_qua_loi("INVALID_INPUT", f"Lớp của môn {ma_mon} thiếu thứ/ca hợp lệ.")
            if thu not in range(2, 7) or ca not in CAC_CA:
                return _ket_qua_loi("INVALID_INPUT", f"Lớp của môn {ma_mon} phải học từ Thứ 2 đến Thứ 6 và có ca từ 1 đến 4.")

    model = cp_model.CpModel()
    x = {}                         # x[(i, j)] = 1 nếu môn i chọn lớp j
    theo_o = defaultdict(list)     # (thu, ca) -> các biến lớp trong ô đó
    theo_thu = defaultdict(list)   # thu -> các biến lớp học trong ngày đó

    for i, mon in enumerate(danh_sach_mon):
        for j, lop in enumerate(mon["cac_lop"]):
            bien = model.new_bool_var(f"chon_{i}_{j}")
            x[(i, j)] = bien
            theo_o[(int(lop["thu"]), int(lop["ca"]))].append(bien)
            theo_thu[int(lop["thu"])].append(bien)

    # Cứng 1: chọn đúng một lớp cho mỗi môn.
    for i, mon in enumerate(danh_sach_mon):
        model.add_exactly_one([x[(i, j)] for j in range(len(mon["cac_lop"]))])

    # Cứng 2: cùng thứ/ca không thể chọn nhiều lớp.
    for cac_bien in theo_o.values():
        if len(cac_bien) > 1:
            model.add_at_most_one(cac_bien)

    trong_so = _trong_so_muc_tieu(len(danh_sach_mon))
    bien_ngay = []
    bien_khoang_trong = []
    cac_bien_phat_buoi = []

    # Mềm 1: số ngày có học. Biến ngày = 1 khi ít nhất một lớp trong ngày được chọn.
    for thu, cac_bien in theo_thu.items():
        ngay = model.new_bool_var(f"ngay_{thu}")
        for bien in cac_bien:
            model.add_implication(bien, ngay)
        bien_ngay.append(ngay)

    # Mềm 2: ca trống bên trong khoảng từ ca đầu tiên đến ca cuối cùng.
    for thu in theo_thu:
        o = {}
        for ca in CAC_CA:
            cac_bien = theo_o.get((thu, ca))
            if cac_bien:
                o[ca] = model.new_bool_var(f"o_{thu}_{ca}")
                model.add(o[ca] == sum(cac_bien))
        for ca in CAC_CA[1:-1]:
            truoc = [o[c] for c in CAC_CA if c < ca and c in o]
            sau = [o[c] for c in CAC_CA if c > ca and c in o]
            if not truoc or not sau:
                continue
            co_truoc = model.new_bool_var(f"truoc_{thu}_{ca}")
            co_sau = model.new_bool_var(f"sau_{thu}_{ca}")
            khoang_trong = model.new_bool_var(f"trong_{thu}_{ca}")
            for v in truoc:
                model.add(co_truoc >= v)
            for v in sau:
                model.add(co_sau >= v)
            dang_hoc = o[ca] if ca in o else 0
            model.add(khoang_trong >= co_truoc + co_sau - dang_hoc - 1)
            bien_khoang_trong.append(khoang_trong)

    # Mềm 3: phạt lớp nằm ngoài buổi ưu tiên. Chỉ áp dụng khi người dùng chọn.
    if uu_tien_buoi in ("sang", "chieu"):
        cac_ca_khong_uu_tien = CHIEU if uu_tien_buoi == "sang" else SANG
        for (i, j), bien in x.items():
            if int(danh_sach_mon[i]["cac_lop"][j]["ca"]) in cac_ca_khong_uu_tien:
                cac_bien_phat_buoi.append(bien)

    model.minimize(
        trong_so["ngay"] * sum(bien_ngay)
        + trong_so["khoang_trong"] * sum(bien_khoang_trong)
        + sum(cac_bien_phat_buoi)
    )

    cac_phuong_an = []
    trang_thai_dau = None
    trang_thai_giai_dau = None
    while len(cac_phuong_an) < so_phuong_an:
        thoi_gian_con = THOI_GIAN_TOI_DA_MOI_LAN - (time.perf_counter() - bat_dau)
        if thoi_gian_con <= 0.02:
            break
        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = max(0.02, thoi_gian_con)
        # Một worker + seed cố định giúp kết quả dễ tái tạo hơn khi demo/kiểm thử.
        solver.parameters.num_search_workers = 1
        solver.parameters.random_seed = 2026
        trang_thai = solver.solve(model)
        if trang_thai_dau is None:
            trang_thai_dau = trang_thai
            trang_thai_giai_dau = solver.status_name(trang_thai)
        if trang_thai not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            break

        chon = [k for k, bien in x.items() if solver.value(bien) == 1]
        lop_chon = {
            danh_sach_mon[i]["ma_mon"]: danh_sach_mon[i]["cac_lop"][j]
            for i, j in chon
        }
        so_ngay, so_khoang_trong, so_ca_khong_uu_tien = _thong_ke(lop_chon, uu_tien_buoi)
        phuong_an = {
            "lop": lop_chon,
            "so_ngay": so_ngay,
            "so_khoang_trong": so_khoang_trong,
            "so_ca_khong_uu_tien": so_ca_khong_uu_tien,
            "diem": int(round(solver.objective_value)),
            # Đây là trạng thái của lần giải trên mô hình hiện tại (các tổ hợp trước đã bị loại).
            "trang_thai_lan_giai": solver.status_name(trang_thai),
        }
        cac_phuong_an.append(phuong_an)
        # Cấm đúng tổ hợp vừa tìm để lần giải tiếp theo phải tìm tổ hợp khác.
        model.add_bool_or([x[k].negated() for k in chon])

    thoi_gian = round(time.perf_counter() - bat_dau, 4)
    cac_phuong_an.sort(key=lambda pa: (
        pa["diem"], pa["so_ngay"], pa["so_khoang_trong"],
        pa["so_ca_khong_uu_tien"],
        tuple(sorted(str(lop.get("ma_lop", "")) for lop in pa["lop"].values())),
    ))
    if not cac_phuong_an:
        if trang_thai_dau == cp_model.INFEASIBLE:
            return _ket_qua_loi(
                "INFEASIBLE",
                "Không có thời khóa biểu thỏa các ràng buộc cứng. Hãy bỏ bớt môn hoặc thay đổi khung giờ tránh học.",
                thoi_gian,
            )
        return _ket_qua_loi(
            "UNKNOWN",
            "Thuật toán chưa tìm được phương án trong thời gian cho phép. Hãy thử ít môn hơn hoặc chạy lại.",
            thoi_gian,
        )

    return {
        # OPTIMAL chỉ khẳng định phương án đầu tiên được chứng minh tối ưu toàn cục.
        "trang_thai": "OPTIMAL" if trang_thai_dau == cp_model.OPTIMAL else "FEASIBLE",
        "trang_thai_giai_dau": trang_thai_giai_dau,
        "ket_qua": cac_phuong_an[0]["lop"],
        "cac_phuong_an": cac_phuong_an,
        "so_phuong_an_tim_duoc": len(cac_phuong_an),
        "thoi_gian": thoi_gian,
        "ngan_sach_giai_giay": THOI_GIAN_TOI_DA_MOI_LAN,
        "tieu_chi_toi_uu": [
            "Ít ngày đến trường nhất",
            "Ít ca trống giữa các ca học nhất",
            "Ưu tiên buổi học nếu người dùng đã chọn",
        ],
        "trong_so_muc_tieu": trong_so,
    }
