import { useState } from "react";
import { traCuuMonDaHoc } from "../../api/academicApi";

function nhanTrangThai(row) {
  if (row.diem_tong_ket !== null && row.diem_tong_ket !== undefined && row.diem_tong_ket !== "") {
    return Number(row.diem_tong_ket) > 4
      ? <span className="chip" style={{ color: "var(--success)", borderColor: "var(--success)" }}>Đạt</span>
      : <span className="chip full">Rớt</span>;
  }
  if (row.da_dat === true) return <span className="chip" style={{ color: "var(--success)", borderColor: "var(--success)" }}>Đạt</span>;
  if (row.da_dat === false) return <span className="chip full">Rớt</span>;
  return <span className="chip">Chờ kết quả</span>;
}

export default function QuanTriTraCuuMonDaHoc() {
  const [mssv, setMssv] = useState("");
  const [ketQua, setKetQua] = useState(null);
  const [loi, setLoi] = useState(null);
  const [dangTim, setDangTim] = useState(false);

  async function xuLyTim(e) {
    e.preventDefault();
    setLoi(null);
    setKetQua(null);
    setDangTim(true);
    try {
      setKetQua(await traCuuMonDaHoc(mssv.trim()));
    } catch (err) {
      setLoi(err.message || "Không tra cứu được lịch sử học tập.");
    } finally {
      setDangTim(false);
    }
  }

  return (
    <div>
      <div className="admin-toolbar"><h1>Tra cứu lịch sử học tập</h1></div>
      <div className="panel" style={{ marginBottom: 18 }}>
        <form onSubmit={xuLyTim} style={{ display: "flex", gap: 10 }}>
          <input className="search-box" style={{ marginBottom: 0 }} placeholder="Nhập MSSV…" aria-label="Mã số sinh viên" value={mssv} onChange={(e) => setMssv(e.target.value)} />
          <button className="btn-primary" style={{ width: "auto" }} type="submit" disabled={dangTim || !mssv.trim()}>
            {dangTim ? "Đang tra cứu…" : "Tra cứu"}
          </button>
        </form>
      </div>
      {loi && <div className="alert" role="alert" style={{ marginBottom: 14 }}>{loi}</div>}

      {ketQua && (
        <div className="panel">
          <div className="schedule-panel-heading"><div><h2>{ketQua.sinh_vien.ho_ten} — {ketQua.sinh_vien.mssv}</h2></div><span className="result-count">{ketQua.danh_sach.length} bản ghi</span></div>
          {ketQua.danh_sach.length === 0 ? <p className="table-empty">Sinh viên chưa có lịch sử học tập được ghi nhận.</p> : (
            <div className="table-scroll-region">
              <table className="data-table">
                <thead><tr><th>Học kỳ</th><th>Mã HP</th><th>Tên học phần</th><th>Mã lớp</th><th>Tín chỉ</th><th>Điểm</th><th>Kết quả</th></tr></thead>
                <tbody>{ketQua.danh_sach.map((row) => (
                  <tr key={`${row.nguon}-${row.id}`}>
                    <td>{row.hoc_ky_hien_thi || "Chưa xác định"}</td>
                    <td className="mono">{row.ma_mon || "—"}</td>
                    <td>{row.ten_mon || row.lop_hoc_phan_detail?.ten_mon || "—"}</td>
                    <td className="mono">{row.lop_hoc_phan_detail?.ma_lop || "—"}</td>
                    <td>{row.so_tin_chi || "—"}</td>
                    <td>{row.diem_tong_ket == null ? "—" : Number(row.diem_tong_ket).toFixed(2)}</td>
                    <td>{nhanTrangThai(row)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
