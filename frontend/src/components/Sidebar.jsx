import { NavLink } from "react-router-dom";

const linkClass = ({ isActive }) =>
  "role-nav-link" + (isActive ? " active" : "");

export default function Sidebar({ thongTin }) {
  const vaiTro = thongTin?.vai_tro;

  return (
    <aside className="role-sidebar">

      {vaiTro === "sinh_vien" && (
        <>
          <div className="role-group-label">
            Học tập
          </div>

          <NavLink to="/dang-ky" className={linkClass}>
            Đăng ký học phần
          </NavLink>

          <NavLink
            to="/thoi-khoa-bieu-cua-toi"
            className={linkClass}
          >
            Thời khóa biểu của tôi
          </NavLink>

          <NavLink
            to="/mon-hoc-da-hoc"
            className={linkClass}
          >
            Lịch sử học tập
          </NavLink>
        </>
      )}

      {vaiTro === "giang_vien" && (
        <>
          <div className="role-group-label">
            Giảng dạy
          </div>

          <NavLink
            to="/lich-day-cua-toi"
            className={linkClass}
          >
            Lịch giảng dạy
          </NavLink>

          <NavLink
            to="/nhap-diem"
            className={linkClass}
          >
            Nhập điểm học phần
          </NavLink>
        </>
      )}

      {vaiTro === "can_bo_dao_tao" && (
        <>
          <div className="role-group-label">
            Chung
          </div>

          <NavLink
            to="/quan-ly-dao-tao/tong-quan"
            className={linkClass}
          >
            Tổng quan
          </NavLink>

          <div className="role-group-label">
            Học vụ
          </div>

          <NavLink
            to="/quan-ly-dao-tao/hoc-ky"
            className={linkClass}
          >
            Học kỳ
          </NavLink>

          <NavLink
            to="/quan-ly-dao-tao/mon-hoc"
            className={linkClass}
          >
            Môn học
          </NavLink>

          <NavLink
            to="/quan-ly-dao-tao/lop-hoc-phan"
            className={linkClass}
          >
            Lớp học phần
          </NavLink>

          <NavLink
            to="/quan-ly-dao-tao/phong-hoc"
            className={linkClass}
          >
            Phòng học
          </NavLink>

          <div className="role-group-label">
            Kết quả
          </div>

          <NavLink
            to="/quan-ly-dao-tao/ket-qua-dang-ky"
            className={linkClass}
          >
            Kết quả đăng ký
          </NavLink>

          <NavLink
            to="/quan-ly-dao-tao/tra-cuu-mon-da-hoc"
            className={linkClass}
          >
            Tra cứu kết quả học tập
          </NavLink>
        </>
      )}

      {vaiTro === "quan_tri" && (
        <>
          <div className="role-group-label">
            Quản lý tài khoản
          </div>

          <NavLink
            to="/quan-tri-tai-khoan/sinh-vien"
            className={linkClass}
          >
            Sinh viên
          </NavLink>

          <NavLink
            to="/quan-tri-tai-khoan/giang-vien"
            className={linkClass}
          >
            Giảng viên
          </NavLink>

          <NavLink
            to="/quan-tri-tai-khoan/can-bo-dao-tao"
            className={linkClass}
          >
            Cán bộ đào tạo
          </NavLink>
        </>
      )}

    </aside>
  );
}