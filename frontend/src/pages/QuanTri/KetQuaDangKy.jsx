import { useEffect, useRef, useState } from "react";
import { layKetQuaDangKy, layThongKeKetQuaDangKy, quanTriApi } from "../../api/academicApi";
import ChonHocKy from "../../components/ChonHocKy";

const CA_TEN = { 1: "Ca 1", 2: "Ca 2", 3: "Ca 3", 4: "Ca 4" };
const THU_TEN = { 2: "T2", 3: "T3", 4: "T4", 5: "T5", 6: "T6", 7: "T7", 8: "CN" };
const KICH_THUOC_TRANG_CHO_PHEP = [10, 25, 50, 100];

function nhanTrangThai(dk) {
  if (dk.diem_tong_ket == null) return <span className="status-pill" style={{ background: "#eef0f3", color: "#59616c" }}>Chưa nhập điểm</span>;
  return Number(dk.diem_tong_ket) > 4
    ? <span className="status-pill status-open">Đạt</span>
    : <span className="status-pill status-full">Rớt</span>;
}

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function thamSoLoc(tuKhoa, locKetQua) {
  const params = { paginate: "1", search: tuKhoa.trim() };
  if (locKetQua === "dat") params.da_dat = "dat";
  else if (locKetQua === "rot") params.da_dat = "rot";
  else if (locKetQua === "cho") params.da_dat = "cho";
  return params;
}

function dongCSV(dk) {
  const lop = dk.lop_hoc_phan_detail || {};
  const ketQua = dk.diem_tong_ket == null ? "Chưa nhập điểm" : Number(dk.diem_tong_ket) > 4 ? "Đạt" : "Rớt";
  return [dk.mssv, dk.ten_sinh_vien, lop.ma_mon, lop.ten_mon, lop.ma_lop, THU_TEN[lop.thu], CA_TEN[lop.ca], dk.diem_tong_ket ?? "", ketQua];
}

export default function QuanTriKetQuaDangKy() {
  const [hocKyId, setHocKyId] = useState(null);
  const [danhSach, setDanhSach] = useState([]);
  const [tongBanGhi, setTongBanGhi] = useState(0);
  const [thongKe, setThongKe] = useState({ tong: 0, dat: 0, rot: 0, cho: 0 });
  const [dangTai, setDangTai] = useState(false);
  const [loi, setLoi] = useState(null);
  const [dangXuat, setDangXuat] = useState(false);
  const [tuKhoa, setTuKhoa] = useState("");
  const [locKetQua, setLocKetQua] = useState("tat_ca");
  const [trang, setTrang] = useState(1);
  const [kichThuocTrang, setKichThuocTrang] = useState(25);
  const [refreshKey, setRefreshKey] = useState(0);
  const requestSequence = useRef(0);

  useEffect(() => {
    if (!hocKyId) {
      setDanhSach([]);
      setTongBanGhi(0);
      setThongKe({ tong: 0, dat: 0, rot: 0, cho: 0 });
      setDangTai(false);
      return undefined;
    }

    let alive = true;
    const sequence = ++requestSequence.current;
    const timer = window.setTimeout(async () => {
      setDangTai(true);
      setLoi(null);
      try {
        const params = {
          ...thamSoLoc(tuKhoa, locKetQua),
          page: String(trang),
          page_size: String(kichThuocTrang),
        };
        const [pageData, summary] = await Promise.all([
          layKetQuaDangKy(hocKyId, params),
          layThongKeKetQuaDangKy(hocKyId),
        ]);
        if (!alive || sequence !== requestSequence.current) return;

        const rows = Array.isArray(pageData?.results) ? pageData.results : [];
        const count = Number(pageData?.count || 0);
        const pageCount = Math.max(1, Math.ceil(count / kichThuocTrang));
        if (trang > pageCount) {
          setTrang(pageCount);
          return;
        }
        setDanhSach(rows);
        setTongBanGhi(count);
        setThongKe(summary || { tong: count, dat: 0, rot: 0, cho: 0 });
      } catch (err) {
        if (alive && sequence === requestSequence.current) {
          setLoi(err.message || "Không tải được kết quả đăng ký.");
          setDanhSach([]);
          setTongBanGhi(0);
        }
      } finally {
        if (alive && sequence === requestSequence.current) setDangTai(false);
      }
    }, tuKhoa.trim() ? 250 : 80);

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [hocKyId, trang, kichThuocTrang, tuKhoa, locKetQua, refreshKey]);

  function xuLyChonHocKy(id) {
    setHocKyId(id);
    setTrang(1);
    setTuKhoa("");
    setLocKetQua("tat_ca");
  }

  async function xuLyHuy(dk) {
    if (!window.confirm(`Hủy đăng ký của ${dk.mssv} – lớp ${dk.lop_hoc_phan_detail.ma_lop}?`)) return;
    setLoi(null);
    try {
      await quanTriApi.xoa("ketQuaDangKy", dk.id);
      if (danhSach.length === 1 && trang > 1) setTrang((p) => p - 1);
      else setRefreshKey((key) => key + 1);
    } catch (err) {
      setLoi(err.message || "Không thể hủy lượt đăng ký.");
    }
  }



  async function xuatCSV() {
    if (!hocKyId || dangXuat) return;
    setDangXuat(true);
    setLoi(null);
    try {
      const baseParams = { ...thamSoLoc(tuKhoa, locKetQua), page_size: "100", page: "1" };
      const first = await layKetQuaDangKy(hocKyId, baseParams);
      const allRows = [...(first.results || [])];
      const count = Number(first.count || 0);
      const pages = Math.ceil(count / 100);
      for (let page = 2; page <= pages; page += 1) {
        const data = await layKetQuaDangKy(hocKyId, { ...baseParams, page: String(page) });
        allRows.push(...(data.results || []));
      }
      const headers = ["MSSV", "Sinh viên", "Mã môn", "Môn học", "Mã lớp", "Thứ", "Ca", "Điểm tổng kết", "Kết quả"];
      const csv = "\uFEFF" + [headers, ...allRows.map(dongCSV)].map((row) => row.map(csvCell).join(",")).join("\r\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `ket-qua-dang-ky-${hocKyId || "hoc-ky"}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setLoi(err.message || "Không thể xuất báo cáo CSV.");
    } finally {
      setDangXuat(false);
    }
  }

  const tongTrang = Math.max(1, Math.ceil(tongBanGhi / kichThuocTrang));
  const trangHieuLuc = Math.min(trang, tongTrang);
  const tu = tongBanGhi ? (trangHieuLuc - 1) * kichThuocTrang + 1 : 0;
  const den = Math.min(trangHieuLuc * kichThuocTrang, tongBanGhi);

  return (
    <div className="registration-results-page">
      <div className="admin-toolbar crud-toolbar">
        <div><h1>Kết quả đăng ký</h1></div>
        {/* <button type="button" className="btn-secondary" onClick={() => setRefreshKey((key) => key + 1)} disabled={!hocKyId || dangTai}>↻ Làm mới</button> */}
      </div>
      <ChonHocKy onXem={xuLyChonHocKy} />
      {loi && <div className="alert" role="alert" style={{ marginBottom: 14 }}>{loi}</div>}

      {hocKyId && <>
        <div className="history-stats result-stats">
          <div className="history-stat"><span>Tổng lượt đăng ký</span><strong>{thongKe.tong ?? 0}</strong></div>
          <div className="history-stat"><span>Đã đạt</span><strong>{thongKe.dat ?? 0}</strong></div>
          <div className="history-stat"><span>Rớt</span><strong>{thongKe.rot ?? 0}</strong></div>
          <div className="history-stat"><span>Chưa nhập điểm</span><strong>{thongKe.cho ?? 0}</strong></div>
        </div>
        <section className="panel results-table-panel">
          <div className="crud-table-toolbar">
            <div className="search-field crud-search-field"><span aria-hidden="true">⌕</span><input aria-label="Tìm kết quả đăng ký" placeholder="Tìm MSSV, sinh viên, môn học hoặc mã lớp…" value={tuKhoa} onChange={(e) => { setTuKhoa(e.target.value); setTrang(1); }} />{tuKhoa && <button type="button" className="clear-search" aria-label="Xóa từ khóa" onClick={() => { setTuKhoa(""); setTrang(1); }}>×</button>}</div>
            <div className="results-tools">
              <select className="filter-select" value={locKetQua} aria-label="Lọc theo kết quả" onChange={(e) => { setLocKetQua(e.target.value); setTrang(1); }}><option value="tat_ca">Tất cả trạng thái</option><option value="cho">Chưa nhập điểm</option><option value="dat">Đạt</option><option value="rot">Rớt</option></select>
              <button type="button" className="btn-secondary" onClick={xuatCSV} disabled={!tongBanGhi || dangXuat}>{dangXuat ? "Đang xuất…" : "Xuất CSV lọc"}</button>
            </div>
          </div>
          {dangTai ? <div className="tt-empty-state">Đang tải dữ liệu…</div> : <div className="table-scroll-region result-table-scroll"><table className="data-table result-table"><thead><tr><th>MSSV</th><th>Sinh viên</th><th>Lớp học phần</th><th>Môn học</th><th>Lịch học</th><th>Điểm tổng kết</th><th>Kết quả</th><th>Thao tác</th></tr></thead>
            <tbody>{danhSach.map((dk) => {
              const lop = dk.lop_hoc_phan_detail || {};
              return <tr key={dk.id}><td className="mono">{dk.mssv}</td><td><strong>{dk.ten_sinh_vien}</strong></td><td className="mono">{lop.ma_lop || "—"}</td><td><strong>{lop.ten_mon || "—"}</strong><span className="table-subtext">{lop.ma_mon || ""}</span></td><td>{THU_TEN[lop.thu] || "—"}<span className="table-subtext">{CA_TEN[lop.ca] || "—"}</span></td><td>{dk.diem_tong_ket == null ? "—" : Number(dk.diem_tong_ket).toFixed(2)}</td><td>{nhanTrangThai(dk)}</td><td><div className="row-actions result-actions"><button type="button" className="icon-btn danger" onClick={() => xuLyHuy(dk)}>Hủy đăng ký</button></div></td></tr>;
            })}
              {!danhSach.length && <tr><td colSpan={8} className="table-empty-cell">{tongBanGhi ? "Không có dữ liệu phù hợp với bộ lọc." : "Không có lượt đăng ký phù hợp trong học kỳ này."}</td></tr>}
            </tbody></table></div>}
          {!dangTai && <div className="table-pagination"><span>Hiển thị <strong>{tu}–{den}</strong> trong <strong>{tongBanGhi}</strong> kết quả phù hợp</span><div className="pagination-controls"><label>Hàng/trang <select value={kichThuocTrang} onChange={(e) => { setKichThuocTrang(Number(e.target.value)); setTrang(1); }}>{KICH_THUOC_TRANG_CHO_PHEP.map((n) => <option key={n} value={n}>{n}</option>)}</select></label><button type="button" className="pagination-button" disabled={trangHieuLuc <= 1} onClick={() => setTrang(1)}>«</button><button type="button" className="pagination-button" disabled={trangHieuLuc <= 1} onClick={() => setTrang((p) => Math.max(1, p - 1))}>Trước</button><span className="pagination-page">{trangHieuLuc} / {tongTrang}</span><button type="button" className="pagination-button" disabled={trangHieuLuc >= tongTrang} onClick={() => setTrang((p) => Math.min(tongTrang, p + 1))}>Sau</button><button type="button" className="pagination-button" disabled={trangHieuLuc >= tongTrang} onClick={() => setTrang(tongTrang)}>»</button></div></div>}
        </section>
      </>}
    </div>
  );
}
