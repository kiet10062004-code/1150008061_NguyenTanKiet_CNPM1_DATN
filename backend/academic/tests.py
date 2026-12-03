"""
Bộ test hồi quy cho các lỗi logic đã sửa. Chạy:  python manage.py test academic scheduler
"""
from datetime import date, timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import (
    CanBoDaoTao, DangKy, GiangVien, HocKy, LichSuHocTap, LopHocPhan, MonHoc, PhuongAnThoiKhoaBieu, PhongHoc, SinhVien,
)
from .views import hoc_ky_hien_tai, xu_ly_hoc_ky_qua_han

API = "/api/academic"


def tao_client(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


class NenTang(TestCase):
    """Dữ liệu mẫu: 1 học kỳ cũ đã chốt, 1 học kỳ đang mở, 2 môn, vài lớp, 1 sinh viên, 1 cán bộ."""

    def setUp(self):
        now = timezone.now()
        self.hk_cu = HocKy.objects.create(loai=1, nam_hoc="2024-2025", da_xu_ly_dong=True)
        self.hk = HocKy.objects.create(
            loai=2, nam_hoc="2024-2025", dang_mo_dang_ky=True, tin_chi_toi_da=24,
            gio_mo_dang_ky=now - timedelta(days=1), gio_dong_dang_ky=now + timedelta(days=1),
        )
        self.m1 = MonHoc.objects.create(ma_mon="M1", ten_mon="Mon 1", so_tin_chi=3)
        self.m2 = MonHoc.objects.create(ma_mon="M2", ten_mon="Mon 2", so_tin_chi=3)
        self.l_cu = LopHocPhan.objects.create(hoc_ky=self.hk_cu, mon_hoc=self.m1, ma_lop="M1_CU", thu=2, ca=1)
        self.l1a = LopHocPhan.objects.create(hoc_ky=self.hk, mon_hoc=self.m1, ma_lop="M1_A", thu=2, ca=1, si_so_toi_thieu=0)
        self.l1b = LopHocPhan.objects.create(hoc_ky=self.hk, mon_hoc=self.m1, ma_lop="M1_B", thu=3, ca=1, si_so_toi_thieu=0)
        self.l2 = LopHocPhan.objects.create(hoc_ky=self.hk, mon_hoc=self.m2, ma_lop="M2_A", thu=4, ca=1, si_so_toi_thieu=0)

        self.u = User.objects.create_user("sv1", password="pw123456")
        self.sv = SinhVien.objects.create(mssv="1", ho_ten="SV Một", user=self.u)
        self.c = tao_client(self.u)

        self.ucb = User.objects.create_user("cb", password="pw123456")
        CanBoDaoTao.objects.create(ma_cb="cb", ho_ten="Cán bộ", user=self.ucb)
        self.cb = tao_client(self.ucb)

        self.uad = User.objects.create_user("ad", password="pw123456", is_staff=True)
        self.ad = tao_client(self.uad)


class TestDangKy(NenTang):
    def dk(self, lop):
        return self.c.post(f"{API}/dang-ky/", {"lop_hoc_phan": lop.id}, format="json")

    def test_dang_ky_binh_thuong(self):
        self.assertEqual(self.dk(self.l1a).status_code, 201)

    def test_khong_dang_ky_trung_lop_hai_lan(self):
        self.dk(self.l2)
        r = self.dk(self.l2)
        self.assertEqual(r.status_code, 400)

    def test_khong_dang_ky_hai_nhom_cung_mon(self):
        self.assertEqual(self.dk(self.l1a).status_code, 201)
        self.assertEqual(self.dk(self.l1b).status_code, 400)

    def test_khong_dang_ky_mon_da_dat_qua_api(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu, da_dat=True)
        self.hk.cho_phep_cai_thien = False
        self.hk.save(update_fields=["cho_phep_cai_thien"])
        self.assertEqual(self.dk(self.l1a).status_code, 400)

    def test_khong_dang_ky_mon_da_dat_nhap_truc_tiep_khi_cam_cai_thien(self):
        LichSuHocTap.objects.create(sinh_vien=self.sv, mon_hoc=self.m1, da_dat=True)
        self.hk.cho_phep_cai_thien = False
        self.hk.save(update_fields=["cho_phep_cai_thien"])
        self.assertEqual(self.dk(self.l1a).status_code, 400)

    def test_ket_qua_tu_hoc_ky_chua_chot_khong_bi_coi_la_mon_da_dat(self):
        LichSuHocTap.objects.create(
            sinh_vien=self.sv, mon_hoc=self.m1, lop_hoc_phan=self.l1a,
            hoc_ky=self.hk, da_dat=True, nguon="dang_ky_cu",
        )
        self.hk.cho_phep_cai_thien = False
        self.hk.save(update_fields=["cho_phep_cai_thien"])
        response = self.dk(self.l1b)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["loai"], "hoc_moi")

    def test_lop_khong_ton_tai(self):
        r = self.c.post(f"{API}/dang-ky/", {"lop_hoc_phan": 99999}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_lop_khong_thuoc_hoc_ky_bi_chan(self):
        lop = LopHocPhan.objects.create(hoc_ky=None, mon_hoc=self.m2, ma_lop="NULLHK", thu=7, ca=4)
        self.assertEqual(self.dk(lop).status_code, 400)

    def test_trung_ca_bi_chan(self):
        m3 = MonHoc.objects.create(ma_mon="M3", ten_mon="Mon 3", so_tin_chi=3)
        l3 = LopHocPhan.objects.create(hoc_ky=self.hk, mon_hoc=m3, ma_lop="M3_A", thu=4, ca=1)  
        self.assertEqual(self.dk(self.l2).status_code, 201)
        self.assertEqual(self.dk(l3).status_code, 400)

    def test_lop_day_bi_chan(self):
        self.l2.si_so_toi_da = 1
        self.l2.save()
        u2 = User.objects.create_user("s2", password="x")
        DangKy.objects.create(sinh_vien=SinhVien.objects.create(mssv="2", ho_ten="B", user=u2), lop_hoc_phan=self.l2)
        self.assertEqual(self.dk(self.l2).status_code, 400)

    def test_vuot_tin_chi_bi_chan(self):
        self.hk.tin_chi_toi_da = 3
        self.hk.save()
        self.assertEqual(self.dk(self.l1a).status_code, 201)
        self.assertEqual(self.dk(self.l2).status_code, 400)

    def test_hoc_ky_dong_bi_chan(self):
        self.hk.dang_mo_dang_ky = False
        self.hk.save()
        self.assertEqual(self.dk(self.l2).status_code, 400)

    def test_khong_doi_lop_bang_patch(self):
        dk = DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l1a)
        r = self.c.patch(f"{API}/dang-ky/{dk.id}/", {"lop_hoc_phan": self.l_cu.id}, format="json")
        self.assertEqual(r.status_code, 405)

    def test_huy_dang_ky_trong_ky_dang_mo(self):
        dk = DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l1a)
        self.assertEqual(self.c.delete(f"{API}/dang-ky/{dk.id}/").status_code, 204)

    def test_khong_xoa_duoc_dang_ky_hoc_ky_cu(self):
        dk = DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu, da_dat=True)
        r = self.c.delete(f"{API}/dang-ky/{dk.id}/")
        self.assertIn(r.status_code, (400, 404))
        self.assertTrue(DangKy.objects.filter(id=dk.id).exists())

    def test_khong_huy_khi_da_co_ket_qua(self):
        dk = DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l1a, da_dat=True)
        self.assertEqual(self.c.delete(f"{API}/dang-ky/{dk.id}/").status_code, 400)

    def test_khong_huy_sau_gio_dong_du_co_the_chua_chay_tac_vu_dong_ky(self):
        dk = DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l1a)
        self.hk.gio_dong_dang_ky = timezone.now() - timedelta(seconds=5)
        self.hk.dang_mo_dang_ky = True 
        self.hk.da_xu_ly_dong = False
        self.hk.save(update_fields=["gio_dong_dang_ky", "dang_mo_dang_ky", "da_xu_ly_dong"])
        response = self.c.delete(f"{API}/dang-ky/{dk.id}/")
        self.assertEqual(response.status_code, 400)
        self.assertTrue(DangKy.objects.filter(pk=dk.pk).exists())
        self.assertTrue(HocKy.objects.get(pk=self.hk.pk).da_xu_ly_dong)

    def test_hang_loat_thanh_cong(self):
        r = self.c.post(f"{API}/dang-ky/hang-loat/", {"lop_hoc_phan_ids": [self.l1a.id, self.l2.id]}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(DangKy.objects.filter(sinh_vien=self.sv).count(), 2)

    def test_hang_loat_loi_thi_khong_dang_ky_lop_nao(self):
        r = self.c.post(f"{API}/dang-ky/hang-loat/", {"lop_hoc_phan_ids": [self.l2.id, self.l1a.id, self.l1b.id]}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(DangKy.objects.filter(sinh_vien=self.sv).count(), 0)


class TestHienThi(NenTang):
    def ma_lop(self, r):
        return [x["lop_hoc_phan_detail"]["ma_lop"] for x in r.json()]

    def test_tkb_serializer_co_ma_mon_de_giao_dien_dung_on_dinh(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        response = self.c.get(f"{API}/dang-ky/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()[0]["lop_hoc_phan_detail"]["ma_mon"], self.m2.ma_mon)

    def test_api_an_nut_huy_ngay_sau_gio_dong_du_co_chua_chot_co_hieu_luc(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        self.hk.gio_dong_dang_ky = timezone.now() - timedelta(seconds=5)
        self.hk.dang_mo_dang_ky = True 
        self.hk.da_xu_ly_dong = False
        self.hk.save(update_fields=["gio_dong_dang_ky", "dang_mo_dang_ky", "da_xu_ly_dong"])
        response = self.c.get(f"{API}/dang-ky/")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()[0]["co_the_huy"])

    def test_api_tra_ve_quyen_huy_dang_ky_theo_trang_thai_hoc_ky(self):
        dk = DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        response = self.c.get(f"{API}/dang-ky/?hoc_ky={self.hk.id}")
        self.assertTrue(response.json()[0]["co_the_huy"])
        self.hk.dang_mo_dang_ky = False
        self.hk.da_xu_ly_dong = True
        self.hk.save(update_fields=["dang_mo_dang_ky", "da_xu_ly_dong"])
        response = self.c.get(f"{API}/dang-ky/?hoc_ky={self.hk.id}")
        self.assertFalse(response.json()[0]["co_the_huy"])

    def test_mon_da_dat_nhap_truc_tiep_bi_an_khi_cam_cai_thien(self):
        LichSuHocTap.objects.create(sinh_vien=self.sv, mon_hoc=self.m1, da_dat=True)
        self.hk.cho_phep_cai_thien = False
        self.hk.save(update_fields=["cho_phep_cai_thien"])
        response = self.c.get(f"{API}/mon-hoc/")
        self.assertEqual(response.status_code, 200)
        ma_mon_hien_thi = {row["ma_mon"] for row in response.json()}
        self.assertNotIn(self.m1.ma_mon, ma_mon_hien_thi)
        self.assertIn(self.m2.ma_mon, ma_mon_hien_thi)

    def test_tkb_chi_hien_hoc_ky_hien_tai(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu, da_dat=True)
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        self.assertEqual(self.ma_lop(self.c.get(f"{API}/dang-ky/")), ["M2_A"])

    def test_tkb_trong_khi_khong_co_ky_nao(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        self.hk.dang_mo_dang_ky = False
        self.hk.save()
        self.assertEqual(self.ma_lop(self.c.get(f"{API}/dang-ky/")), [])

    def test_tkb_van_hien_khi_het_han_dang_ky_nhung_ky_dang_dien_ra(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        self.hk.dang_mo_dang_ky = False
        self.hk.ngay_bat_dau = date.today() - timedelta(days=3)
        self.hk.ngay_ket_thuc = date.today() + timedelta(days=60)
        self.hk.save()
        self.assertEqual(hoc_ky_hien_tai().id, self.hk.id)
        self.assertEqual(self.ma_lop(self.c.get(f"{API}/dang-ky/")), ["M2_A"])

    def test_mon_da_dat_bi_an_con_sv_khac_van_thay(self):
        self.hk.cho_phep_cai_thien = False
        self.hk.save(update_fields=["cho_phep_cai_thien"])
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu, da_dat=True)
        ds = [m["ma_mon"] for m in self.c.get(f"{API}/mon-hoc/").json()]
        self.assertNotIn("M1", ds)
        self.assertIn("M2", ds)
        u2 = User.objects.create_user("s2", password="x")
        SinhVien.objects.create(mssv="2", ho_ten="B", user=u2)
        ds2 = [m["ma_mon"] for m in tao_client(u2).get(f"{API}/mon-hoc/").json()]
        self.assertIn("M1", ds2)

    def test_mon_rot_van_hien_de_hoc_lai(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu, da_dat=False)
        mon = {m["ma_mon"]: m for m in self.c.get(f"{API}/mon-hoc/").json()}
        self.assertTrue(mon["M1"]["da_hoc"])
        self.assertFalse(mon["M1"]["da_dat"])

    def test_mon_da_hoc_giu_lich_su_ky_cu(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu, da_dat=True)
        self.assertEqual(self.ma_lop(self.c.get(f"{API}/mon-hoc-da-hoc/")), ["M1_CU"])

    def test_mon_da_hoc_khong_tinh_lop_bi_huy(self):
        self.hk.dang_mo_dang_ky = False
        self.hk.da_xu_ly_dong = True
        self.hk.save()
        self.l1a.da_huy = True
        self.l1a.save()
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l1a)
        self.assertEqual(self.ma_lop(self.c.get(f"{API}/mon-hoc-da-hoc/")), [])

    def test_ky_dang_hoc_chua_cham_chua_tinh_la_da_hoc(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        self.hk.dang_mo_dang_ky = False
        self.hk.da_xu_ly_dong = True
        self.hk.ngay_bat_dau = date.today() - timedelta(days=3)
        self.hk.ngay_ket_thuc = date.today() + timedelta(days=60)
        self.hk.save()
        self.assertEqual(self.ma_lop(self.c.get(f"{API}/mon-hoc-da-hoc/")), [])
        DangKy.objects.filter(sinh_vien=self.sv).update(da_dat=True)  
        self.assertEqual(self.ma_lop(self.c.get(f"{API}/mon-hoc-da-hoc/")), ["M2_A"])


    def test_lich_su_loc_theo_hoc_ky_gom_lop_va_nhap_truc_tiep(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu, da_dat=True)
        LichSuHocTap.objects.create(
            sinh_vien=self.sv, mon_hoc=self.m2, hoc_ky=self.hk,
            da_dat=False, nguon="nhap_truc_tiep",
        )

        cu = self.c.get(f"{API}/mon-hoc-da-hoc/?hoc_ky={self.hk_cu.id}")
        hien_tai = self.c.get(f"{API}/mon-hoc-da-hoc/?hoc_ky={self.hk.id}")

        self.assertEqual(cu.status_code, 200)
        self.assertEqual([row["ma_mon"] for row in cu.json()], ["M1"])
        self.assertEqual(hien_tai.status_code, 200)
        self.assertEqual([row["ma_mon"] for row in hien_tai.json()], ["M2"])
        self.assertEqual(hien_tai.json()[0]["hoc_ky"], self.hk.id)

    def test_lich_su_loc_rieng_ban_ghi_chua_xac_dinh_hoc_ky(self):
        LichSuHocTap.objects.create(
            sinh_vien=self.sv, mon_hoc=self.m1, da_dat=True,
            nguon="nhap_truc_tiep",
        )
        response = self.c.get(f"{API}/mon-hoc-da-hoc/?hoc_ky=chua_xac_dinh")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([row["ma_mon"] for row in response.json()], ["M1"])
        self.assertIsNone(response.json()[0]["hoc_ky"])

    def test_lich_su_tra_ve_loi_ro_rang_khi_hoc_ky_khong_hop_le(self):
        sai_dinh_dang = self.c.get(f"{API}/mon-hoc-da-hoc/?hoc_ky=abc")
        khong_ton_tai = self.c.get(f"{API}/mon-hoc-da-hoc/?hoc_ky=999999")
        self.assertEqual(sai_dinh_dang.status_code, 400)
        self.assertEqual(khong_ton_tai.status_code, 404)


class TestQuanTriLop(NenTang):
    URL = f"{API}/quan-tri/lop-hoc-phan/"

    def base(self, **kw):
        d = {"hoc_ky": self.hk.id, "mon_hoc": self.m2.id, "thu": 5, "ca": 2, "si_so_toi_da": 30, "si_so_toi_thieu": 5}
        d.update(kw)
        return d

    def test_trung_phong(self):
        p = PhongHoc.objects.create(ma_phong="P1", suc_chua=40)
        self.assertEqual(self.cb.post(self.URL, self.base(ma_lop="A", phong_hoc=p.id), format="json").status_code, 201)
        r = self.cb.post(self.URL, self.base(ma_lop="B", phong_hoc=p.id), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("phong_hoc", r.json())

    def test_trung_giang_vien(self):
        g = GiangVien.objects.create(ma_gv="G1", ho_ten="GV")
        self.cb.post(self.URL, self.base(ma_lop="A", giang_vien=g.id), format="json")
        r = self.cb.post(self.URL, self.base(ma_lop="B", giang_vien=g.id), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("giang_vien", r.json())

    def test_hai_lop_chua_xep_phong_gv_cung_gio_van_tao_duoc(self):
        self.assertEqual(self.cb.post(self.URL, self.base(ma_lop="A"), format="json").status_code, 201)
        self.assertEqual(self.cb.post(self.URL, self.base(ma_lop="B"), format="json").status_code, 201)

    def test_dung_lai_phong_cua_lop_da_huy(self):
        p = PhongHoc.objects.create(ma_phong="P2", suc_chua=40)
        r1 = self.cb.post(self.URL, self.base(ma_lop="A", phong_hoc=p.id), format="json")
        self.cb.patch(f"{self.URL}{r1.json()['id']}/", {"da_huy": True}, format="json")
        self.assertEqual(self.cb.post(self.URL, self.base(ma_lop="B", phong_hoc=p.id), format="json").status_code, 201)

    def test_vuot_suc_chua(self):
        p = PhongHoc.objects.create(ma_phong="P3", suc_chua=20)
        r = self.cb.post(self.URL, self.base(ma_lop="A", phong_hoc=p.id, si_so_toi_da=50), format="json")
        self.assertEqual(r.status_code, 400)

    def test_si_so_toi_thieu_lon_hon_toi_da(self):
        r = self.cb.post(self.URL, self.base(ma_lop="A", si_so_toi_thieu=99), format="json")
        self.assertEqual(r.status_code, 400)

    def test_ma_lop_trung_thong_bao_tieng_viet_co_dau(self):
        self.cb.post(self.URL, self.base(ma_lop="A"), format="json")
        r = self.cb.post(self.URL, self.base(ma_lop="A", thu=6), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("Mã lớp này đã được sử dụng.", r.json()["ma_lop"])

    def test_bat_buoc_chon_hoc_ky(self):
        d = self.base(ma_lop="A")
        d["hoc_ky"] = None
        self.assertEqual(self.cb.post(self.URL, d, format="json").status_code, 400)

    def test_sua_lop_cu_khong_tu_bao_trung_voi_chinh_no(self):
        p = PhongHoc.objects.create(ma_phong="P4", suc_chua=40)
        r1 = self.cb.post(self.URL, self.base(ma_lop="A", phong_hoc=p.id), format="json")
        r = self.cb.patch(f"{self.URL}{r1.json()['id']}/", {"si_so_toi_da": 35}, format="json")
        self.assertEqual(r.status_code, 200)

    def test_khong_doi_gio_lop_da_co_sinh_vien(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        r = self.cb.patch(f"{self.URL}{self.l2.id}/", {"thu": 2, "ca": 2}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_khong_giam_si_so_duoi_so_da_dang_ky(self):
        u2 = User.objects.create_user("s2", password="x")
        sv2 = SinhVien.objects.create(mssv="2", ho_ten="B", user=u2)
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        DangKy.objects.create(sinh_vien=sv2, lop_hoc_phan=self.l2)
        r = self.cb.patch(f"{self.URL}{self.l2.id}/", {"si_so_toi_da": 1, "si_so_toi_thieu": 1}, format="json")
        self.assertEqual(r.status_code, 400)


    def test_lop_hoc_ky_da_dong_hien_dung_trang_thai_khong_phai_huy(self):
        response = self.cb.get(f"{self.URL}?paginate=1&search=M1_CU")
        self.assertEqual(response.status_code, 200)
        row = response.json()["results"][0]
        self.assertEqual(row["trang_thai_hien_thi"], "Đã đóng đăng ký")
        self.assertFalse(row["da_huy"])

    def test_khong_chuyen_ban_ghi_lop_sang_hoc_ky_khac(self):
        response = self.cb.patch(
            f"{self.URL}{self.l_cu.id}/", {"hoc_ky": self.hk.id}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.l_cu.refresh_from_db()
        self.assertEqual(self.l_cu.hoc_ky_id, self.hk_cu.id)

    def test_lop_thuoc_hoc_ky_da_chot_la_read_only(self):
        response = self.cb.patch(
            f"{self.URL}{self.l_cu.id}/", {"si_so_toi_da": 50}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.l_cu.refresh_from_db()
        self.assertEqual(self.l_cu.si_so_toi_da, 60)

    def test_sao_chep_lop_sang_ky_moi_khong_sao_chep_dang_ky_ket_qua(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu, da_dat=True)
        hk_moi = HocKy.objects.create(loai=1, nam_hoc="2025-2026")
        response = self.cb.post(
            f"{self.URL}{self.l_cu.id}/sao-chep-sang-hoc-ky/",
            {"ma_lop": "M1_COPY", "hoc_ky": hk_moi.id}, format="json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        new_id = response.json()["id"]
        self.assertNotEqual(new_id, self.l_cu.id)
        self.assertEqual(response.json()["hoc_ky"], hk_moi.id)
        self.assertFalse(response.json()["da_huy"])
        self.assertEqual(DangKy.objects.filter(lop_hoc_phan=self.l_cu, da_dat=True).count(), 1)
        self.assertEqual(DangKy.objects.filter(lop_hoc_phan_id=new_id).count(), 0)
        self.l_cu.refresh_from_db()
        self.assertEqual(self.l_cu.hoc_ky_id, self.hk_cu.id)



class TestBaoToanDuLieu(NenTang):
    def test_khong_xoa_mon_da_co_lop(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu, da_dat=True)
        r = self.cb.delete(f"{API}/quan-tri/mon-hoc/{self.m1.id}/")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(DangKy.objects.count(), 1)

    def test_khong_xoa_hoc_ky_da_co_lop(self):
        r = self.cb.delete(f"{API}/quan-tri/hoc-ky/{self.hk_cu.id}/")
        self.assertEqual(r.status_code, 400)
        self.l_cu.refresh_from_db()
        self.assertEqual(self.l_cu.hoc_ky_id, self.hk_cu.id)

    def test_khong_xoa_lop_da_co_sinh_vien(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        self.assertEqual(self.cb.delete(f"{API}/quan-tri/lop-hoc-phan/{self.l2.id}/").status_code, 400)

    def test_xoa_lop_chua_co_ai_dang_ky_duoc(self):
        self.assertEqual(self.cb.delete(f"{API}/quan-tri/lop-hoc-phan/{self.l2.id}/").status_code, 204)

    def test_khong_xoa_lop_duoc_dung_trong_lich_su_hoc_tap(self):
        LichSuHocTap.objects.create(sinh_vien=self.sv, mon_hoc=self.m2, lop_hoc_phan=self.l2, hoc_ky=self.hk, da_dat=True)
        response = self.cb.delete(f"{API}/quan-tri/lop-hoc-phan/{self.l2.id}/")
        self.assertEqual(response.status_code, 400)
        self.assertTrue(LichSuHocTap.objects.filter(lop_hoc_phan=self.l2).exists())

    def test_tao_sinh_vien_trung_username_khong_tao_ho_so_dang_do(self):
        r = self.ad.post(f"{API}/quan-tri/sinh-vien/", {"mssv": "99", "ho_ten": "X", "username": "sv1", "password": "abcdef"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertFalse(SinhVien.objects.filter(mssv="99").exists())

    def test_tao_sinh_vien_thieu_mat_khau(self):
        r = self.ad.post(f"{API}/quan-tri/sinh-vien/", {"mssv": "98", "ho_ten": "X", "username": "abc"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertFalse(SinhVien.objects.filter(mssv="98").exists())

    def test_tao_sinh_vien_day_du(self):
        r = self.ad.post(f"{API}/quan-tri/sinh-vien/", {"mssv": "97", "ho_ten": "X", "username": "newsv", "password": "abcdef"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertTrue(User.objects.filter(username="newsv").exists())

    def test_xoa_sinh_vien_xoa_ca_tai_khoan(self):
        self.ad.delete(f"{API}/quan-tri/sinh-vien/{self.sv.id}/")
        self.assertFalse(User.objects.filter(username="sv1").exists())

    def test_can_bo_khong_the_doi_lop_hoac_cham_dat_rot_thu_cong(self):
        dk = DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)
        r = self.cb.patch(f"{API}/quan-tri/ket-qua-dang-ky/{dk.id}/", {"lop_hoc_phan": self.l1a.id, "da_dat": True}, format="json")
        self.assertEqual(r.status_code, 405)
        dk.refresh_from_db()
        self.assertEqual(dk.lop_hoc_phan_id, self.l2.id)
        self.assertIsNone(dk.da_dat)

    def test_can_bo_khong_the_cham_diem_thu_cong_khi_hoc_ky_da_chot(self):
        dk = DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu)
        r = self.cb.patch(f"{API}/quan-tri/ket-qua-dang-ky/{dk.id}/", {"da_dat": True}, format="json")
        self.assertEqual(r.status_code, 405)


class TestHocKy(NenTang):
    URL = f"{API}/quan-tri/hoc-ky/"

    def test_tuy_chon_cai_thien_duoc_luu_va_tra_ve_qua_api(self):
        response = self.cb.patch(
            f"{self.URL}{self.hk.id}/",
            {"cho_phep_cai_thien": False},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.hk.refresh_from_db()
        self.assertFalse(self.hk.cho_phep_cai_thien)
        self.assertFalse(response.json()["cho_phep_cai_thien"])

    def test_gio_mo_sau_gio_dong(self):
        now = timezone.now()
        r = self.cb.post(self.URL, {"loai": 3, "nam_hoc": "2030-2031", "gio_mo_dang_ky": (now + timedelta(days=5)).isoformat(),
                                    "gio_dong_dang_ky": (now + timedelta(days=1)).isoformat(), "tin_chi_toi_da": 20}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_ngay_bat_dau_sau_ngay_ket_thuc(self):
        r = self.cb.post(self.URL, {"loai": 3, "nam_hoc": "2030-2031", "ngay_bat_dau": "2031-02-01", "ngay_ket_thuc": "2031-01-01", "tin_chi_toi_da": 20}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_tin_chi_khong_hop_le(self):
        r = self.cb.post(self.URL, {"loai": 3, "nam_hoc": "2030-2031", "tin_chi_toi_da": 0}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_tao_hoc_ky_lich_su_khong_can_gio(self):
        r = self.cb.post(self.URL, {"loai": 3, "nam_hoc": "2020-2021", "da_xu_ly_dong": "true", "dang_mo_dang_ky": "false", "tin_chi_toi_da": 24,
                                    "gio_mo_dang_ky": "", "gio_dong_dang_ky": ""}, format="json")
        self.assertEqual(r.status_code, 201)

    def test_khong_mo_lai_hoc_ky_da_chot(self):
        r = self.cb.patch(f"{self.URL}{self.hk_cu.id}/", {"dang_mo_dang_ky": True}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_khong_gia_han_hoc_ky_da_chot(self):
        r = self.cb.patch(f"{self.URL}{self.hk_cu.id}/", {"gio_dong_dang_ky": (timezone.now() + timedelta(days=3)).isoformat()}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_mo_hoc_ky_moi_dong_hoc_ky_dang_mo_truoc_do(self):
        now = timezone.now()
        r = self.cb.post(self.URL, {"loai": 3, "nam_hoc": "2030-2031", "dang_mo_dang_ky": "true", "tin_chi_toi_da": 20,
                                    "gio_mo_dang_ky": (now - timedelta(hours=1)).isoformat(), "gio_dong_dang_ky": (now + timedelta(days=2)).isoformat()}, format="json")
        self.assertEqual(r.status_code, 201)
        self.hk.refresh_from_db()
        self.assertFalse(self.hk.dang_mo_dang_ky)

    def test_dong_dang_ky_huy_lop_thieu_si_so(self):
        l = LopHocPhan.objects.create(hoc_ky=self.hk, mon_hoc=self.m2, ma_lop="THIEU", thu=7, ca=4, si_so_toi_thieu=5)
        self.hk.gio_dong_dang_ky = timezone.now() - timedelta(minutes=1)
        self.hk.save()
        xu_ly_hoc_ky_qua_han()
        l.refresh_from_db()
        self.hk.refresh_from_db()
        self.assertTrue(l.da_huy)
        self.assertTrue(self.hk.da_xu_ly_dong)
        self.assertFalse(self.hk.dang_mo_dang_ky)


class TestNhapDiemGiangVien(NenTang):
    URL = f"{API}/giang-vien"

    def setUp(self):
        super().setUp()
        self.ug = User.objects.create_user("gv", password="pw123456")
        self.gv = GiangVien.objects.create(ma_gv="GV01", ho_ten="Giảng viên Một", user=self.ug)
        self.gv_client = tao_client(self.ug)
        self.l_cu.giang_vien = self.gv
        self.l_cu.save(update_fields=["giang_vien"])
        self.dk = DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu)

    def test_danh_sach_lop_va_sinh_vien_chi_hien_lop_duoc_phan_cong(self):
        response = self.gv_client.get(f"{self.URL}/lop-nhap-diem/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(self.l_cu.id, [lop["id"] for lop in response.json()])
        roster = self.gv_client.get(f"{self.URL}/lop-nhap-diem/{self.l_cu.id}/")
        self.assertEqual(roster.status_code, 200)
        self.assertEqual(roster.json()["danh_sach"][0]["mssv"], self.sv.mssv)

    def test_diem_tren_4_la_dat_va_duoi_hoac_bang_4_la_rot(self):
        r = self.gv_client.patch(f"{self.URL}/dang-ky/{self.dk.id}/diem/", {"diem_tong_ket": "4.00"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertFalse(r.json()["da_dat"])
        self.dk.refresh_from_db()
        self.assertEqual(str(self.dk.diem_tong_ket), "4.00")
        self.assertFalse(self.dk.da_dat)

        r = self.gv_client.patch(f"{self.URL}/dang-ky/{self.dk.id}/diem/", {"diem_tong_ket": "4.01"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.json()["da_dat"])
        self.dk.refresh_from_db()
        self.assertTrue(self.dk.da_dat)
        self.assertEqual(str(self.dk.diem_tong_ket), "4.01")

    def test_diem_duoc_dong_bo_vao_lich_su_hoc_tap(self):
        r = self.gv_client.patch(f"{self.URL}/dang-ky/{self.dk.id}/diem/", {"diem_tong_ket": "8.50"}, format="json")
        self.assertEqual(r.status_code, 200)
        hs = LichSuHocTap.objects.get(sinh_vien=self.sv, mon_hoc=self.l_cu.mon_hoc, lop_hoc_phan=self.l_cu)
        self.assertEqual(str(hs.diem_tong_ket), "8.50")
        self.assertTrue(hs.da_dat)
        lịch_sử = self.c.get(f"{API}/mon-hoc-da-hoc/")
        self.assertEqual(lịch_sử.status_code, 200)
        self.assertEqual(lịch_sử.json()[0]["diem_tong_ket"], 8.5)
        self.assertTrue(lịch_sử.json()[0]["da_dat"])

    def test_diem_ngoai_khoang_bi_tu_choi(self):
        for diem in ("-0.1", "10.01", "abc"):
            r = self.gv_client.patch(f"{self.URL}/dang-ky/{self.dk.id}/diem/", {"diem_tong_ket": diem}, format="json")
            self.assertEqual(r.status_code, 400)

    def test_khong_cho_nhap_diem_khi_hoc_ky_chua_chot(self):
        self.l1a.giang_vien = self.gv
        self.l1a.save(update_fields=["giang_vien"])
        dk = DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l1a)
        r = self.gv_client.patch(f"{self.URL}/dang-ky/{dk.id}/diem/", {"diem_tong_ket": "7"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_giang_vien_khong_duoc_nhap_diem_lop_cua_nguoi_khac(self):
        other_user = User.objects.create_user("gv2", password="pw123456")
        GiangVien.objects.create(ma_gv="GV02", ho_ten="Giảng viên Hai", user=other_user)
        r = tao_client(other_user).patch(f"{self.URL}/dang-ky/{self.dk.id}/diem/", {"diem_tong_ket": "7"}, format="json")
        self.assertEqual(r.status_code, 404)

    def test_can_bo_khong_duoc_nhap_diem_va_khong_con_api_nhap_dat_rot_thu_cong(self):
        r = self.cb.patch(f"{API}/quan-tri/ket-qua-dang-ky/{self.dk.id}/", {"da_dat": True}, format="json")
        self.assertEqual(r.status_code, 405)
        r = self.cb.post(f"{API}/quan-tri/nhap-mon-da-hoc/", {"mssv": self.sv.mssv, "mon_hoc": self.m1.id, "da_dat": True}, format="json")
        self.assertEqual(r.status_code, 404)


class TestGoiYThoiKhoaBieu(NenTang):
    URL = "/api/scheduler/goi-y/"

    def goi(self, **kw):
        return self.c.post(self.URL, kw, format="json").json()

    def test_ton_trong_o_khong_muon(self):
        kq = self.goi(ma_mon_list=["M1"], o_khong_muon=[{"thu": 2, "ca": 1}])
        self.assertEqual(kq["ket_qua"]["M1"]["ma_lop"], "M1_B")

    def test_danh_sach_mon_rong_co_thong_bao_chinh_xac(self):
        kq = self.goi(ma_mon_list=[], o_khong_muon=[])
        self.assertEqual(kq["trang_thai"], "INFEASIBLE")
        self.assertIn("ít nhất một môn", kq["chi_tiet"])

    def test_khong_chap_nhan_uu_tien_buoi_khong_hop_le(self):
        kq = self.goi(ma_mon_list=["M1"], uu_tien_buoi="dem")
        self.assertEqual(kq["trang_thai"], "INFEASIBLE")
        self.assertIn("uu_tien_buoi", kq["chi_tiet"])

    def test_du_lieu_goi_y_co_ten_mon_de_hien_thi(self):
        kq = self.goi(ma_mon_list=["M1"])
        self.assertIn(kq["trang_thai"], ("OPTIMAL", "FEASIBLE"))
        self.assertEqual(kq["ket_qua"]["M1"]["ten_mon"], "Mon 1")

    def test_tieu_chi_uu_tien_buoi_duoc_chuyen_den_cp_sat(self):
        ket_qua_gia = {"trang_thai": "OPTIMAL", "ket_qua": {}, "cac_phuong_an": [], "thoi_gian": 0.01}
        with patch("scheduler.views.tim_to_hop_toi_uu", return_value=ket_qua_gia) as solver:
            response = self.c.post(
                self.URL,
                {"ma_mon_list": ["M1"], "o_khong_muon": [], "uu_tien_buoi": "sang"},
                format="json",
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(solver.call_args.kwargs["uu_tien_buoi"], "sang")

    def test_cam_het_o_thi_bao_khong_co_lop(self):
        kq = self.goi(ma_mon_list=["M1"], o_khong_muon=[{"thu": 2, "ca": 1}, {"thu": 3, "ca": 1}])
        self.assertEqual(kq["trang_thai"], "INFEASIBLE")
        self.assertTrue(kq["chi_tiet"])

    def test_ma_mon_sai_khong_gay_loi_500(self):
        r = self.c.post(self.URL, {"ma_mon_list": ["KHONGCO"]}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["trang_thai"], "INFEASIBLE")

    def test_khong_goi_y_lop_da_huy(self):
        self.l1a.da_huy = True
        self.l1a.save()
        self.l1b.da_huy = True
        self.l1b.save()
        self.assertEqual(self.goi(ma_mon_list=["M1"])["trang_thai"], "INFEASIBLE")

    def test_khong_goi_y_lop_hoc_ky_khac(self):
        self.l1a.delete()
        self.l1b.delete()  
        self.assertEqual(self.goi(ma_mon_list=["M1"])["trang_thai"], "INFEASIBLE")

    def test_tranh_trung_lich_da_dang_ky(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2)  
        LopHocPhan.objects.create(hoc_ky=self.hk, mon_hoc=self.m1, ma_lop="M1_C", thu=4, ca=1)
        kq = self.goi(ma_mon_list=["M1"])
        self.assertNotEqual(kq["ket_qua"]["M1"]["ma_lop"], "M1_C")

    def test_bo_qua_lop_day(self):
        self.l1a.si_so_toi_da = 1
        self.l1a.save()
        u2 = User.objects.create_user("s2", password="x")
        DangKy.objects.create(sinh_vien=SinhVien.objects.create(mssv="2", ho_ten="B", user=u2), lop_hoc_phan=self.l1a)
        self.assertEqual(self.goi(ma_mon_list=["M1"])["ket_qua"]["M1"]["ma_lop"], "M1_B")

    def test_mon_da_dat_thi_tu_choi(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l_cu, da_dat=True)
        self.hk.cho_phep_cai_thien = False
        self.hk.save(update_fields=["cho_phep_cai_thien"])
        self.assertEqual(self.goi(ma_mon_list=["M1"])["trang_thai"], "INFEASIBLE")

    def test_vuot_tin_chi(self):
        self.hk.tin_chi_toi_da = 3
        self.hk.save()
        self.assertEqual(self.goi(ma_mon_list=["M1", "M2"])["trang_thai"], "INFEASIBLE")

    def test_trung_ma_mon_trong_danh_sach(self):
        kq = self.goi(ma_mon_list=["M1", "M1", "M2"])
        self.assertIn(kq["trang_thai"], ("OPTIMAL", "FEASIBLE"))
        self.assertEqual(set(kq["ket_qua"]), {"M1", "M2"})

    def test_chi_sinh_vien_moi_dung_duoc(self):
        r = self.cb.post(self.URL, {"ma_mon_list": ["M1"]}, format="json")
        self.assertEqual(r.status_code, 403)


class TestGiangVien(NenTang):
    def setUp(self):
        super().setUp()
        self.ug = User.objects.create_user("gv", password="x")
        self.g = GiangVien.objects.create(ma_gv="G", ho_ten="GV", user=self.ug)
        LopHocPhan.objects.filter(pk=self.l_cu.pk).update(giang_vien=self.g)
        LopHocPhan.objects.filter(pk=self.l2.pk).update(giang_vien=self.g)
        LopHocPhan.objects.filter(pk=self.l1a.pk).update(giang_vien=self.g, da_huy=True)
        self.gv_client = tao_client(self.ug)

    def test_lich_day_khong_truyen_hoc_ky_mac_dinh_ky_hien_tai_va_bo_lop_huy(self):
        ds = self.gv_client.get(f"{API}/giang-vien/lich-day-cua-toi/").json()
        self.assertEqual([x["ma_lop"] for x in ds], ["M2_A"])

    def test_lich_day_loc_duoc_hoc_ky_cu(self):
        response = self.gv_client.get(f"{API}/giang-vien/lich-day-cua-toi/?hoc_ky={self.hk_cu.id}")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([x["ma_lop"] for x in response.json()], ["M1_CU"])

    def test_lich_day_loc_hoc_ky_hien_tai(self):
        response = self.gv_client.get(f"{API}/giang-vien/lich-day-cua-toi/?hoc_ky={self.hk.id}")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([x["ma_lop"] for x in response.json()], ["M2_A"])

    def test_lich_day_tu_choi_hoc_ky_khong_hop_le(self):
        response = self.gv_client.get(f"{API}/giang-vien/lich-day-cua-toi/?hoc_ky=khong-hop-le")
        self.assertEqual(response.status_code, 400)

    def test_lich_day_tu_choi_hoc_ky_khong_ton_tai(self):
        response = self.gv_client.get(f"{API}/giang-vien/lich-day-cua-toi/?hoc_ky=999999")
        self.assertEqual(response.status_code, 404)

    def test_lich_day_tu_choi_hoc_ky_rong(self):
        response = self.gv_client.get(f"{API}/giang-vien/lich-day-cua-toi/?hoc_ky=")
        self.assertEqual(response.status_code, 400)

    def test_tai_khoan_khong_phai_giang_vien_khong_xem_duoc_lich(self):
        response = self.c.get(f"{API}/giang-vien/lich-day-cua-toi/?hoc_ky={self.hk.id}")
        self.assertEqual(response.status_code, 403)


class TestGoiYBoQuaLopDaHuy(NenTang):
    def test_lop_da_huy_khong_bi_tinh_la_da_dang_ky_khi_goi_y(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l1a)
        self.l1a.da_huy = True
        self.l1a.save(update_fields=["da_huy"])
        fake_result = {"trang_thai": "OPTIMAL", "ket_qua": {}, "cac_phuong_an": [], "thoi_gian": 0.01}
        with patch("scheduler.views.tim_to_hop_toi_uu", return_value=fake_result) as solver:
            response = self.c.post(
                "/api/scheduler/goi-y/",
                {"ma_mon_list": [self.m1.ma_mon], "o_khong_muon": []},
                format="json",
            )
        self.assertEqual(response.status_code, 200)
        solver.assert_called_once()
        cac_mon = solver.call_args.args[0]
        self.assertEqual([m["ma_mon"] for m in cac_mon], [self.m1.ma_mon])
        self.assertEqual({lop["ma_lop"] for lop in cac_mon[0]["cac_lop"]}, {self.l1b.ma_lop})


class TestQuanTriPhanTrang(NenTang):
    def test_server_side_pagination_va_search(self):
        MonHoc.objects.create(ma_mon="CS999", ten_mon="Tim kiem rieng", so_tin_chi=2)
        response = self.cb.get(f"{API}/quan-tri/mon-hoc/?paginate=1&page=1&page_size=1&search=CS999")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 1)
        self.assertEqual(len(response.json()["results"]), 1)
        self.assertEqual(response.json()["results"][0]["ma_mon"], "CS999")


class TestKetQuaDangKyQuanTri(NenTang):
    URL = f"{API}/quan-tri/ket-qua-dang-ky/"

    def test_ket_qua_dang_ky_co_phan_trang_loc_trang_thai_va_thong_ke_hoc_ky(self):
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l1a, diem_tong_ket="8.00", da_dat=True)
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l2, diem_tong_ket="4.00", da_dat=False)
        user2 = User.objects.create_user("sv2", password="pw123456")
        sv2 = SinhVien.objects.create(mssv="2", ho_ten="SV Hai", user=user2)
        DangKy.objects.create(sinh_vien=sv2, lop_hoc_phan=self.l1b, da_dat=None, diem_tong_ket=None)

        page = self.cb.get(f"{self.URL}?hoc_ky={self.hk.id}&paginate=1&page=1&page_size=1&da_dat=dat")
        self.assertEqual(page.status_code, 200)
        self.assertEqual(page.json()["count"], 1)
        self.assertEqual(len(page.json()["results"]), 1)
        self.assertTrue(page.json()["results"][0]["da_dat"])

        summary = self.cb.get(f"{self.URL}thong-ke/?hoc_ky={self.hk.id}")
        self.assertEqual(summary.status_code, 200)
        self.assertEqual(summary.json(), {"tong": 3, "dat": 1, "rot": 1, "cho": 1})


class TestPhuongAnThoiKhoaBieu(NenTang):
    URL = f"{API}/phuong-an-tkb/"

    def test_luu_va_tai_phuong_an_khong_tu_dang_ky(self):
        response = self.c.post(self.URL, {"ten_phuong_an": "Lịch cân bằng", "lop_hoc_phan_ids": [self.l1a.id, self.l2.id]}, format="json")
        self.assertEqual(response.status_code, 201, response.content)
        self.assertTrue(response.json()["hieu_luc"])
        self.assertEqual(DangKy.objects.filter(sinh_vien=self.sv).count(), 0)
        response_get = self.c.get(self.URL)
        self.assertEqual(response_get.status_code, 200)
        self.assertEqual(len(response_get.json()), 1)
        self.assertEqual(response_get.json()[0]["ten_phuong_an"], "Lịch cân bằng")

    def test_khong_luu_phuong_an_trung_ca(self):
        response = self.c.post(self.URL, {"ten_phuong_an": "Lịch lỗi", "lop_hoc_phan_ids": [self.l1a.id, self.l1b.id]}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_khong_luu_phuong_an_vuot_tin_chi(self):
        self.hk.tin_chi_toi_da = 3
        self.hk.save(update_fields=["tin_chi_toi_da"])
        response = self.c.post(self.URL, {"ten_phuong_an": "Quá tải", "lop_hoc_phan_ids": [self.l1a.id, self.l2.id]}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_sinh_vien_chi_thay_phuong_an_cua_minh(self):
        self.c.post(self.URL, {"ten_phuong_an": "Của sv1", "lop_hoc_phan_ids": [self.l1a.id, self.l2.id]}, format="json")
        u2 = User.objects.create_user("sv2", password="pw123456")
        SinhVien.objects.create(mssv="2", ho_ten="SV Hai", user=u2)
        response = tao_client(u2).get(self.URL)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [])

    def test_khong_cho_sinh_vien_khac_xoa_phuong_an(self):
        response = self.c.post(self.URL, {"ten_phuong_an": "Của sv1", "lop_hoc_phan_ids": [self.l1a.id, self.l2.id]}, format="json")
        plan_id = response.json()["id"]
        u2 = User.objects.create_user("sv2", password="pw123456")
        SinhVien.objects.create(mssv="2", ho_ten="SV Hai", user=u2)
        response_delete = tao_client(u2).delete(f"{self.URL}{plan_id}/")
        self.assertEqual(response_delete.status_code, 404)
        self.assertTrue(PhuongAnThoiKhoaBieu.objects.filter(id=plan_id).exists())

    def test_phuong_an_bi_danh_dau_khong_hop_le_sau_khi_da_dang_ky_mon_trong_do(self):
        response = self.c.post(self.URL, {"ten_phuong_an": "Lịch dự kiến", "lop_hoc_phan_ids": [self.l1a.id, self.l2.id]}, format="json")
        self.assertEqual(response.status_code, 201)
        DangKy.objects.create(sinh_vien=self.sv, lop_hoc_phan=self.l1a)
        ds = self.c.get(self.URL).json()
        self.assertEqual(len(ds), 1)
        self.assertFalse(ds[0]["hieu_luc"])

    def test_phuong_an_ky_cu_van_duoc_hien_thi_nhung_khong_con_hop_le(self):
        response = self.c.post(self.URL, {"ten_phuong_an": "Lịch kỳ mở", "lop_hoc_phan_ids": [self.l1a.id, self.l2.id]}, format="json")
        self.assertEqual(response.status_code, 201)
        self.hk.dang_mo_dang_ky = False
        self.hk.da_xu_ly_dong = True
        self.hk.save(update_fields=["dang_mo_dang_ky", "da_xu_ly_dong"])
        ds = self.c.get(self.URL).json()
        self.assertEqual(len(ds), 1)
        self.assertFalse(ds[0]["hieu_luc"])


class TestDuLieuDemo(NenTang):
    def test_seed_demo_data_tao_duoc_du_lieu_de_chay_cpsat(self):
        from io import StringIO
        from django.core.management import call_command

        output = StringIO()
        call_command("seed_demo_data", password="DemoTest2026!", stdout=output)

        self.assertTrue(MonHoc.objects.filter(ma_mon="DEMO-CS101").exists())
        self.assertTrue(LopHocPhan.objects.filter(ma_lop="DEMO-CS101-01", da_huy=False).exists())
        self.assertTrue(SinhVien.objects.filter(user__username="demo_sinhvien").exists())
        self.assertTrue(CanBoDaoTao.objects.filter(user__username="demo_canbo").exists())
        self.assertIn("thành công", output.getvalue())

    def test_seed_demo_data_chay_lap_lai_khong_nhan_doi_lop(self):
        from io import StringIO
        from django.core.management import call_command

        call_command("seed_demo_data", password="DemoTest2026!", stdout=StringIO())
        so_lop_lan_mot = LopHocPhan.objects.filter(ma_lop__startswith="DEMO-").count()
        call_command("seed_demo_data", password="DemoTest2026!", stdout=StringIO())
        so_lop_lan_hai = LopHocPhan.objects.filter(ma_lop__startswith="DEMO-").count()
        self.assertEqual(so_lop_lan_mot, so_lop_lan_hai)
