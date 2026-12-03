import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { dangNhap } from "../api/authApi";

export default function Login({ onDangNhapThanhCong }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loi, setLoi] = useState(null);
  const [dangXuLy, setDangXuLy] = useState(false);
  const [hienMatKhau, setHienMatKhau] = useState(false);

  const navigate = useNavigate();

  async function xuLySubmit(e) {
    e.preventDefault();
    setLoi(null);
    setDangXuLy(true);

    try {
      await dangNhap(username, password);

      const thongTin = await onDangNhapThanhCong();

      const duongDanTheoVaiTro = {
        quan_tri: "/quan-tri-tai-khoan",
        can_bo_dao_tao: "/quan-ly-dao-tao",
        giang_vien: "/lich-day-cua-toi",
        sinh_vien: "/dang-ky",
      };

      navigate(
        duongDanTheoVaiTro[thongTin?.vai_tro] || "/dang-ky"
      );
    } catch (err) {
      setLoi("Sai tên đăng nhập hoặc mật khẩu.");
    } finally {
      setDangXuLy(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-form-side">
        <form className="login-card" onSubmit={xuLySubmit}>


          <div className="login-card-header">
            <h1>Đăng nhập</h1>

          </div>

          <div className="field">
            <label htmlFor="username">
              Tên đăng nhập
            </label>

            <input
              id="username"
              type="text"
              placeholder="Nhập tên đăng nhập"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoFocus
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">
              Mật khẩu
            </label>

            <div className="login-password-wrap">
              <input
                id="password"
                type={hienMatKhau ? "text" : "password"}
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                className="login-password-toggle"
                onClick={() => setHienMatKhau(!hienMatKhau)}
                aria-label={hienMatKhau ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {hienMatKhau ? "Ẩn" : "Hiện"}
              </button>
            </div>
          </div>

          {loi && (
            <div className="alert" role="alert">
              {loi}
            </div>
          )}

          <button
            className="btn-primary login-submit"
            type="submit"
            disabled={dangXuLy}
          >
            {dangXuLy ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>



        </form>
      </div>
    </div>
  );
}