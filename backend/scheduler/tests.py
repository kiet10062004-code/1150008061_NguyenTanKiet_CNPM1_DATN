"""Chạy: python manage.py test scheduler"""
from django.test import TestCase
from .cp_sat_solver import tim_to_hop_toi_uu


class TimToHopToiUuTestCase(TestCase):

    def test_hai_mon_khac_ca_phai_ra_ket_qua_hop_le(self):
        du_lieu = [
            {"ma_mon": "CS101", "cac_lop": [{"id": 1, "ma_lop": "CS101_N01", "thu": 2, "ca": 1}]},
            {"ma_mon": "CS102", "cac_lop": [{"id": 2, "ma_lop": "CS102_N01", "thu": 2, "ca": 2}]},
        ]
        ket_qua = tim_to_hop_toi_uu(du_lieu)
        self.assertEqual(ket_qua["trang_thai"], "OPTIMAL")

    def test_trung_thu_trung_ca_phai_bao_infeasible(self):
        du_lieu = [
            {"ma_mon": "CS101", "cac_lop": [{"id": 1, "ma_lop": "CS101_N01", "thu": 2, "ca": 1}]},
            {"ma_mon": "CS102", "cac_lop": [{"id": 2, "ma_lop": "CS102_N01", "thu": 2, "ca": 1}]},
        ]
        ket_qua = tim_to_hop_toi_uu(du_lieu)
        self.assertEqual(ket_qua["trang_thai"], "INFEASIBLE")

    def test_thuat_toan_tu_chon_lop_khong_trung_trong_nhieu_lua_chon(self):
        du_lieu = [
            {"ma_mon": "CS101", "cac_lop": [{"id": 1, "ma_lop": "CS101_N01", "thu": 2, "ca": 1}]},
            {"ma_mon": "CS102", "cac_lop": [
                {"id": 2, "ma_lop": "CS102_N01", "thu": 2, "ca": 1},  # trùng
                {"id": 3, "ma_lop": "CS102_N02", "thu": 4, "ca": 1},  # không trùng
            ]},
        ]
        ket_qua = tim_to_hop_toi_uu(du_lieu)
        self.assertEqual(ket_qua["ket_qua"]["CS102"]["ma_lop"], "CS102_N02")
    def test_uu_tien_it_ngay_den_truong(self):
        du_lieu = [
            {"ma_mon": "A", "cac_lop": [
                {"id": 1, "ma_lop": "A1", "thu": 2, "ca": 1},
                {"id": 2, "ma_lop": "A2", "thu": 3, "ca": 1}]},
            {"ma_mon": "B", "cac_lop": [
                {"id": 3, "ma_lop": "B1", "thu": 2, "ca": 2},
                {"id": 4, "ma_lop": "B2", "thu": 4, "ca": 2}]},
        ]
        kq = tim_to_hop_toi_uu(du_lieu)
        self.assertEqual(kq["cac_phuong_an"][0]["so_ngay"], 1)   # A1 + B1 cùng Thứ 2
        self.assertEqual(kq["cac_phuong_an"][0]["so_khoang_trong"], 0)

    def test_tranh_ca_trong_giua_cac_ca(self):
        du_lieu = [
            {"ma_mon": "A", "cac_lop": [{"id": 1, "ma_lop": "A1", "thu": 2, "ca": 1}]},
            {"ma_mon": "B", "cac_lop": [
                {"id": 2, "ma_lop": "B1", "thu": 2, "ca": 4},   # cách A1 hai ca trống
                {"id": 3, "ma_lop": "B2", "thu": 2, "ca": 2}]},
        ]
        kq = tim_to_hop_toi_uu(du_lieu)
        self.assertEqual(kq["ket_qua"]["B"]["ma_lop"], "B2")

    def test_tra_ve_nhieu_phuong_an_khac_nhau(self):
        du_lieu = [
            {"ma_mon": "A", "cac_lop": [
                {"id": 1, "ma_lop": "A1", "thu": 2, "ca": 1},
                {"id": 2, "ma_lop": "A2", "thu": 3, "ca": 1}]},
            {"ma_mon": "B", "cac_lop": [
                {"id": 3, "ma_lop": "B1", "thu": 2, "ca": 2},
                {"id": 4, "ma_lop": "B2", "thu": 4, "ca": 2}]},
        ]
        kq = tim_to_hop_toi_uu(du_lieu)
        to_hop = [tuple(sorted(l["ma_lop"] for l in pa["lop"].values())) for pa in kq["cac_phuong_an"]]
        self.assertEqual(len(to_hop), 3)
        self.assertEqual(len(set(to_hop)), 3)   # 3 phương án đôi một khác nhau
    def test_mon_khong_co_lop_tra_ve_loi_de_hieu_khong_lam_vang_exception(self):
        ket_qua = tim_to_hop_toi_uu([{"ma_mon": "CS404", "cac_lop": []}])
        self.assertEqual(ket_qua["trang_thai"], "INFEASIBLE")
        self.assertIn("CS404", ket_qua["chi_tiet"])
        self.assertEqual(ket_qua["cac_phuong_an"], [])

    def test_dau_vao_rong_duoc_tu_choi_ro_rang(self):
        ket_qua = tim_to_hop_toi_uu([])
        self.assertEqual(ket_qua["trang_thai"], "INVALID_INPUT")
        self.assertIn("ít nhất một môn", ket_qua["chi_tiet"])

    def test_lop_hoc_cuoi_tuan_bi_tu_choi_trong_goi_y(self):
        du_lieu = [
            {"ma_mon": "CS201", "cac_lop": [
                {"id": 1, "ma_lop": "CS201_T7", "thu": 7, "ca": 1},
            ]},
        ]
        ket_qua = tim_to_hop_toi_uu(du_lieu)
        self.assertEqual(ket_qua["trang_thai"], "INVALID_INPUT")
        self.assertIn("Thứ 2 đến Thứ 6", ket_qua["chi_tiet"])

    def test_uu_tien_buoi_sang_chon_lop_sang_khi_cac_tieu_chi_cao_bang_nhau(self):
        du_lieu = [
            {"ma_mon": "A", "cac_lop": [
                {"id": 1, "ma_lop": "A_SANG", "thu": 2, "ca": 1},
                {"id": 2, "ma_lop": "A_CHIEU", "thu": 2, "ca": 3},
            ]},
        ]
        ket_qua = tim_to_hop_toi_uu(du_lieu, uu_tien_buoi="sang", so_phuong_an=1)
        self.assertEqual(ket_qua["ket_qua"]["A"]["ma_lop"], "A_SANG")
        self.assertEqual(ket_qua["cac_phuong_an"][0]["so_ca_khong_uu_tien"], 0)

    def test_it_ngay_hoc_duoc_uu_tien_hon_ca_trong_va_buoi_mong_muon(self):
        # Chọn B vào Thứ 2 tạo hai ca trống và không đúng buổi ưu tiên.
        # Chọn B vào Thứ 3 tránh ca trống/ca chiều nhưng khiến số ngày tăng lên.
        du_lieu = [
            {"ma_mon": "A", "cac_lop": [{"id": 1, "ma_lop": "A_T2_C1", "thu": 2, "ca": 1}]},
            {"ma_mon": "B", "cac_lop": [
                {"id": 2, "ma_lop": "B_T2_C4", "thu": 2, "ca": 4},
                {"id": 3, "ma_lop": "B_T3_C2", "thu": 3, "ca": 2},
            ]},
        ]
        ket_qua = tim_to_hop_toi_uu(du_lieu, uu_tien_buoi="sang", so_phuong_an=1)
        self.assertEqual(ket_qua["ket_qua"]["B"]["ma_lop"], "B_T2_C4")
        self.assertEqual(ket_qua["cac_phuong_an"][0]["so_ngay"], 1)
        # Bộ lập lịch chỉ chấp nhận Thứ 2–Thứ 6: tối đa 2 ca trống/ngày trong 5 ngày.
        # Trọng số ngày phải lớn hơn mọi tổng phạt ca trống + buổi ưu tiên có thể có.
        w = ket_qua["trong_so_muc_tieu"]
        so_khoang_trong_toi_da = 5 * 2
        self.assertGreater(w["ngay"], so_khoang_trong_toi_da * w["khoang_trong"] + len(du_lieu))

    def test_khong_co_buoi_uu_tien_thi_khong_gan_so_ca_ngoai_uu_tien_bang_khong(self):
        du_lieu = [
            {"ma_mon": "A", "cac_lop": [{"id": 1, "ma_lop": "A1", "thu": 2, "ca": 1}]},
        ]
        ket_qua = tim_to_hop_toi_uu(du_lieu, so_phuong_an=1)
        self.assertIsNone(ket_qua["cac_phuong_an"][0]["so_ca_khong_uu_tien"])

    def test_phuong_an_tra_ve_du_chi_so_de_giai_thich(self):
        du_lieu = [
            {"ma_mon": "A", "cac_lop": [
                {"id": 1, "ma_lop": "A1", "thu": 2, "ca": 1},
                {"id": 2, "ma_lop": "A2", "thu": 3, "ca": 1},
            ]},
        ]
        ket_qua = tim_to_hop_toi_uu(du_lieu, so_phuong_an=2)
        self.assertGreaterEqual(ket_qua["so_phuong_an_tim_duoc"], 1)
        for phuong_an in ket_qua["cac_phuong_an"]:
            self.assertIn("diem", phuong_an)
            self.assertIn("so_ngay", phuong_an)
            self.assertIn("so_khoang_trong", phuong_an)
            self.assertIn("trang_thai_lan_giai", phuong_an)
        diem = [p["diem"] for p in ket_qua["cac_phuong_an"]]
        self.assertEqual(diem, sorted(diem))
