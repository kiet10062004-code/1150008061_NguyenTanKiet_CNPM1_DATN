import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";

import Login from "./pages/Login";
import DangKyMonHoc from "./pages/DangKyMonHoc";
import ThoiKhoaBieuCuaToi from "./pages/ThoiKhoaBieuCuaToi";
import LichDayCuaToi from "./pages/LichDayCuaToi";
import GiangVienNhapDiem from "./pages/GiangVienNhapDiem";
import MonHocDaHoc from "./pages/MonHocDaHoc";
import DoiMatKhau from "./pages/DoiMatKhau";

import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";

import QuanTriLayout from "./pages/QuanTri/QuanTriLayout";
import QuanTriTongQuan from "./pages/QuanTri/TongQuan";
import QuanTriMonHoc from "./pages/QuanTri/MonHoc";
import QuanTriLopHocPhan from "./pages/QuanTri/LopHocPhan";
import QuanTriPhongHoc from "./pages/QuanTri/PhongHoc";
import QuanTriHocKy from "./pages/QuanTri/HocKy";
import QuanTriKetQuaDangKy from "./pages/QuanTri/KetQuaDangKy";
import QuanTriTraCuuMonDaHoc from "./pages/QuanTri/TraCuuMonDaHoc";

import QuanTriTaiKhoanLayout from "./pages/QuanTriTaiKhoan/QuanTriTaiKhoanLayout";
import QuanTriSinhVien from "./pages/QuanTri/SinhVien";
import QuanTriGiangVien from "./pages/QuanTri/GiangVien";
import QuanTriCanBoDaoTao from "./pages/QuanTri/CanBoDaoTao";

import { daDangNhap } from "./api/authApi";
import { layThongTinCaNhan } from "./api/academicApi";

function KhungGiaoDien({ thongTin }) {
  return (
    <div className="app-layout">
      <Navbar thongTin={thongTin} />

      <div className="app-layout-body">
        <Sidebar thongTin={thongTin} />

        <main className="shell-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
function layTrangMacDinh(thongTin) {
  const cacTrang = {
    quan_tri: "/quan-tri-tai-khoan",
    can_bo_dao_tao: "/quan-ly-dao-tao",
    giang_vien: "/lich-day-cua-toi",
    sinh_vien: "/dang-ky",
  };

  return cacTrang[thongTin?.vai_tro] || "/login";
}
function CanDangNhap({ daXacThuc, children }) {
  if (!daXacThuc) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function CanLaQuanTriVien({ thongTin, children }) {
  if (!thongTin?.is_staff) {
    return <Navigate to="/dang-ky" replace />;
  }

  return children;
}

function CanLaCanBoDaoTao({ thongTin, children }) {
  if (thongTin?.vai_tro !== "can_bo_dao_tao") {
    return <Navigate to="/dang-ky" replace />;
  }

  return children;
}

function CanLaGiangVien({ thongTin, children }) {
  if (thongTin?.vai_tro !== "giang_vien") {
    return <Navigate to="/dang-ky" replace />;
  }

  return children;
}

export default function App() {
  const [thongTin, setThongTin] = useState(null);
  const [daXacThuc, setDaXacThuc] = useState(daDangNhap());
  const [dangKiemTra, setDangKiemTra] = useState(daDangNhap());

  async function taiThongTinCaNhan() {
    try {
      const tt = await layThongTinCaNhan();

      setThongTin(tt);
      setDaXacThuc(true);

      return tt;
    } catch {
      setThongTin(null);
      setDaXacThuc(false);

      return null;
    } finally {
      setDangKiemTra(false);
    }
  }

  useEffect(() => {
    if (daDangNhap()) {
      taiThongTinCaNhan();
    } else {
      setDangKiemTra(false);
    }
  }, []);

  if (dangKiemTra) return null;

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            <Login onDangNhapThanhCong={taiThongTinCaNhan} />
          }
        />

        <Route element={<KhungGiaoDien thongTin={thongTin} />}>

          <Route
            path="/dang-ky"
            element={
              <CanDangNhap daXacThuc={daXacThuc}>
                <DangKyMonHoc />
              </CanDangNhap>
            }
          />

          <Route
            path="/thoi-khoa-bieu-cua-toi"
            element={
              <CanDangNhap daXacThuc={daXacThuc}>
                <ThoiKhoaBieuCuaToi />
              </CanDangNhap>
            }
          />

          <Route
            path="/mon-hoc-da-hoc"
            element={
              <CanDangNhap daXacThuc={daXacThuc}>
                <MonHocDaHoc />
              </CanDangNhap>
            }
          />

          <Route
            path="/lich-day-cua-toi"
            element={
              <CanDangNhap daXacThuc={daXacThuc}>
                <CanLaGiangVien thongTin={thongTin}>
                  <LichDayCuaToi />
                </CanLaGiangVien>
              </CanDangNhap>
            }
          />

          <Route
            path="/nhap-diem"
            element={
              <CanDangNhap daXacThuc={daXacThuc}>
                <CanLaGiangVien thongTin={thongTin}>
                  <GiangVienNhapDiem />
                </CanLaGiangVien>
              </CanDangNhap>
            }
          />

          <Route
            path="/doi-mat-khau"
            element={
              <CanDangNhap daXacThuc={daXacThuc}>
                <DoiMatKhau />
              </CanDangNhap>
            }
          />

          <Route
            path="/quan-ly-dao-tao"
            element={
              <CanDangNhap daXacThuc={daXacThuc}>
                <CanLaCanBoDaoTao thongTin={thongTin}>
                  <QuanTriLayout />
                </CanLaCanBoDaoTao>
              </CanDangNhap>
            }
          >
            <Route index element={<Navigate to="tong-quan" replace />} />
            <Route path="tong-quan" element={<QuanTriTongQuan />} />
            <Route path="hoc-ky" element={<QuanTriHocKy />} />
            <Route path="mon-hoc" element={<QuanTriMonHoc />} />
            <Route path="lop-hoc-phan" element={<QuanTriLopHocPhan />} />
            <Route path="phong-hoc" element={<QuanTriPhongHoc />} />
            <Route path="ket-qua-dang-ky" element={<QuanTriKetQuaDangKy />} />
            <Route path="tra-cuu-mon-da-hoc" element={<QuanTriTraCuuMonDaHoc />} />
          </Route>

          <Route
            path="/quan-tri-tai-khoan"
            element={
              <CanDangNhap daXacThuc={daXacThuc}>
                <CanLaQuanTriVien thongTin={thongTin}>
                  <QuanTriTaiKhoanLayout />
                </CanLaQuanTriVien>
              </CanDangNhap>
            }
          >
            <Route index element={<Navigate to="sinh-vien" replace />} />
            <Route path="sinh-vien" element={<QuanTriSinhVien />} />
            <Route path="giang-vien" element={<QuanTriGiangVien />} />
            <Route path="can-bo-dao-tao" element={<QuanTriCanBoDaoTao />} />
          </Route>

        </Route>

        <Route
          path="*"
          element={
            <Navigate
              to={
                daXacThuc
                  ? layTrangMacDinh(thongTin)
                  : "/login"
              }
              replace
            />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}