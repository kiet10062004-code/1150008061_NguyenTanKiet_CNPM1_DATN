import { NavLink, useNavigate } from "react-router-dom";
import { dangXuat } from "../api/authApi";

export default function Navbar({ thongTin }) {
  const navigate = useNavigate();

  function xuLyDangXuat() {
    dangXuat();
    navigate("/login", { replace: true });
  }

  return (
    <header className="navbar">
      <div className="brand-name">
        Cổng học vụ
      </div>

      <div className="nav-right">
        <div className="user-chip">
          Xin chào,{" "}
          <strong>
            {thongTin?.ho_ten || "Người dùng"}
          </strong>
        </div>

        <NavLink
          to="/doi-mat-khau"
          className={({ isActive }) =>
            "nav-link" + (isActive ? " active" : "")
          }
        >
          Đổi mật khẩu
        </NavLink>

        <button
          type="button"
          className="btn-ghost"
          onClick={xuLyDangXuat}
        >
          Đăng xuất
        </button>
      </div>
    </header>
  );
}