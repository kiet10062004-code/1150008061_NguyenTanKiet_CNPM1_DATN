import { useState } from "react";
import { doiMatKhau } from "../api/academicApi";

export default function DoiMatKhau() {
  const [matKhauCu, setMatKhauCu] = useState("");
  const [matKhauMoi, setMatKhauMoi] = useState("");
  const [matKhauMoiNhapLai, setMatKhauMoiNhapLai] = useState("");
  const [loi, setLoi] = useState(null);
  const [thongBao, setThongBao] = useState(null);
  const [dangXuLy, setDangXuLy] = useState(false);

  async function xuLySubmit(e) {
    e.preventDefault();
    setLoi(null);
    setThongBao(null);

    if (matKhauMoi !== matKhauMoiNhapLai) {
      setLoi("Mật khẩu mới nhập lại không khớp.");
      return;
    }

    setDangXuLy(true);
    try {
      await doiMatKhau(matKhauCu, matKhauMoi);
      setThongBao("Đổi mật khẩu thành công.");
      setMatKhauCu("");
      setMatKhauMoi("");
      setMatKhauMoiNhapLai("");
    } catch (err) {
      setLoi(err.message);
    } finally {
      setDangXuLy(false);
    }
  }

  return (
    <div className="app-shell">
      <div className="page-header"><h1>Đổi mật khẩu</h1></div>

      <div className="panel" style={{ maxWidth: 420 }}>
        <form onSubmit={xuLySubmit}>
          <div className="field">
            <label>Mật khẩu hiện tại</label>
            <input type="password" value={matKhauCu} onChange={(e) => setMatKhauCu(e.target.value)} required />
          </div>
          <div className="field">
            <label>Mật khẩu mới</label>
            <input type="password" value={matKhauMoi} onChange={(e) => setMatKhauMoi(e.target.value)} required minLength={6} />
          </div>
          <div className="field">
            <label>Nhập lại mật khẩu mới</label>
            <input type="password" value={matKhauMoiNhapLai} onChange={(e) => setMatKhauMoiNhapLai(e.target.value)} required minLength={6} />
          </div>

          {loi && <div className="alert">{loi}</div>}
          {thongBao && <div className="alert success">{thongBao}</div>}

          <button className="btn-primary" type="submit" disabled={dangXuLy}>
            {dangXuLy ? "Đang xử lý..." : "Đổi mật khẩu"}
          </button>
        </form>
      </div>
    </div>
  );
}