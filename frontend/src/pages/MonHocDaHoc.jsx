import { useEffect, useMemo, useRef, useState } from "react";
import { layDanhSachHocKy, layMonHocDaHoc } from "../api/academicApi";

const HOC_KY_CHUA_XAC_DINH = "chua_xac_dinh";

function trangThaiDiem(row) {
  if (row.diem_tong_ket !== null && row.diem_tong_ket !== undefined && row.diem_tong_ket !== "") {
    return Number(row.diem_tong_ket) > 4;
  }
  return row.da_dat;
}

function nhanTrangThai(row) {
  const status = trangThaiDiem(row);
  if (status === true) return <span className="status-pill status-open">Đạt</span>;
  if (status === false) return <span className="status-pill status-full">Rớt</span>;
  return <span className="status-pill" style={{ background: "#eef0f3", color: "#59616c" }}>Chờ kết quả</span>;
}


function soSanhHocKyMoiNhat(a, b) {
  const namA = Number(String(a.nam_hoc || "").match(/\d{4}/)?.[0] || 0);
  const namB = Number(String(b.nam_hoc || "").match(/\d{4}/)?.[0] || 0);
  if (namA !== namB) return namB - namA;

  const loaiA = Number(a.loai || 0);
  const loaiB = Number(b.loai || 0);
  if (loaiA !== loaiB) return loaiB - loaiA;

  const ngayA = String(a.ngay_ket_thuc || a.ngay_bat_dau || "");
  const ngayB = String(b.ngay_ket_thuc || b.ngay_bat_dau || "");
  if (ngayA !== ngayB) return ngayB.localeCompare(ngayA);
  return Number(b.id || 0) - Number(a.id || 0);
}

export default function MonHocDaHoc() {
  const [danhSach, setDanhSach] = useState([]);
  const [danhSachHocKy, setDanhSachHocKy] = useState([]);
  const [hocKyId, setHocKyId] = useState("");
  const [coLichSuChuaXacDinh, setCoLichSuChuaXacDinh] = useState(false);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState(null);
  const [tuKhoa, setTuKhoa] = useState("");
  const [locKetQua, setLocKetQua] = useState("tat_ca");
  const requestIdRef = useRef(0);

  useEffect(() => {
    let conHieuLuc = true;

    async function khoiTao() {
      setDangTai(true);
      setLoi(null);
      try {
        const [terms, lichSuChuaXacDinh] = await Promise.all([
          layDanhSachHocKy(),
          layMonHocDaHoc(HOC_KY_CHUA_XAC_DINH),
        ]);
        if (!conHieuLuc) return;

        const termsSorted = (Array.isArray(terms) ? [...terms] : []).sort(soSanhHocKyMoiNhat);
        const rowsChuaXacDinh = Array.isArray(lichSuChuaXacDinh) ? lichSuChuaXacDinh : [];
        setDanhSachHocKy(termsSorted);
        setCoLichSuChuaXacDinh(rowsChuaXacDinh.length > 0);

        const hocKyMacDinh = termsSorted[0];
        if (hocKyMacDinh) {
          const id = String(hocKyMacDinh.id);
          setHocKyId(id);
          const rows = await layMonHocDaHoc(id);
          if (conHieuLuc) setDanhSach(Array.isArray(rows) ? rows : []);
        } else if (rowsChuaXacDinh.length) {
          setHocKyId(HOC_KY_CHUA_XAC_DINH);
          setDanhSach(rowsChuaXacDinh);
        } else {
          setHocKyId("");
          setDanhSach([]);
        }
      } catch (err) {
        if (conHieuLuc) setLoi(err.message || "Không tải được lịch sử học tập.");
      } finally {
        if (conHieuLuc) setDangTai(false);
      }
    }

    khoiTao();
    return () => { conHieuLuc = false; };
  }, []);

  async function xuLyDoiHocKy(e) {
    const id = e.target.value;
    const requestId = ++requestIdRef.current;
    setHocKyId(id);
    setTuKhoa("");
    setLocKetQua("tat_ca");
    setDanhSach([]);
    setLoi(null);
    if (!id) return;

    setDangTai(true);
    try {
      const rows = await layMonHocDaHoc(id);
      if (requestId === requestIdRef.current) {
        setDanhSach(Array.isArray(rows) ? rows : []);
      }
    } catch (err) {
      if (requestId === requestIdRef.current) {
        setLoi(err.message || "Không tải được lịch sử của học kỳ đã chọn.");
      }
    } finally {
      if (requestId === requestIdRef.current) setDangTai(false);
    }
  }

  const soMonKhacNhau = new Set(
    danhSach.map((row) => row.mon_hoc ?? row.ma_mon).filter((id) => id !== null && id !== undefined)
  ).size;

  const monDat = new Map();
  danhSach.filter((row) => trangThaiDiem(row) === true).forEach((row) => {
    const monId = row.mon_hoc ?? row.ma_mon;
    if (!monDat.has(monId)) {
      monDat.set(monId, Number(row.so_tin_chi || row.lop_hoc_phan_detail?.so_tin_chi || 0));
    }
  });
  const tongTinChi = [...monDat.values()].reduce((tong, tc) => tong + tc, 0);
  const soMonRot = new Set(
    danhSach.filter((row) => trangThaiDiem(row) === false).map((row) => row.mon_hoc ?? row.ma_mon)
  ).size;
  const soChoKetQua = danhSach.filter((row) => trangThaiDiem(row) === null || trangThaiDiem(row) === undefined).length;

  const danhSachLoc = useMemo(() => {
    const q = tuKhoa.trim().toLocaleLowerCase("vi");
    return danhSach
      .filter((row) => {
        const maMon = row.ma_mon || row.lop_hoc_phan_detail?.ma_mon || "";
        const tenMon = row.ten_mon || row.lop_hoc_phan_detail?.ten_mon || "";
        const maLop = row.lop_hoc_phan_detail?.ma_lop || "";
        const status = trangThaiDiem(row);
        const statusText = status === true ? "đạt hoàn thành" : status === false ? "rớt không đạt" : "chờ kết quả";
        const text = `${maMon} ${tenMon} ${maLop} ${statusText}`.toLocaleLowerCase("vi");
        const matchQuery = !q || text.includes(q);
        const matchStatus = locKetQua === "tat_ca" ||
          (locKetQua === "dat" && status === true) ||
          (locKetQua === "rot" && status === false) ||
          (locKetQua === "cho" && (status === null || status === undefined));
        return matchQuery && matchStatus;
      })
      .sort((a, b) => String(a.ma_mon || "").localeCompare(String(b.ma_mon || ""), "vi"));
  }, [danhSach, tuKhoa, locKetQua]);

  const hocKyChon = danhSachHocKy.find((hk) => String(hk.id) === String(hocKyId));
  const dangXemChuaXacDinh = hocKyId === HOC_KY_CHUA_XAC_DINH;
  const tenHocKyDangXem = dangXemChuaXacDinh
    ? "Lịch sử chưa xác định học kỳ"
    : hocKyChon?.ten_hien_thi || "Chưa chọn học kỳ";

  return (
    <div className="app-shell history-page">
      <div className="page-header">
        <div>
          <h1>Lịch sử học tập</h1>
        </div>
      </div>

      {loi && <div className="alert" role="alert">{loi}</div>}

      {/* <div className="history-stats">
        <div className="history-stat"><span>Tổng môn học</span><strong>{soMonKhacNhau}</strong></div>
        <div className="history-stat"><span>Tín chỉ đã đạt</span><strong>{tongTinChi}</strong></div>
        <div className="history-stat"><span>Môn có kết quả rớt</span><strong>{soMonRot}</strong></div>
        <div className="history-stat"><span>Chờ kết quả</span><strong>{soChoKetQua}</strong></div>
      </div> */}

      <section className="panel history-panel">
        <div className="schedule-panel-heading history-panel-heading">
          <div>
            <h2>Kết quả học tập</h2>
            {/* <p className="hint">{tenHocKyDangXem} · {danhSach.length} bản ghi</p> */}
          </div>
          <label className="field-inline-label history-semester-field">
            Học kỳ
            <select
              value={hocKyId}
              onChange={xuLyDoiHocKy}
              aria-label="Chọn học kỳ xem lịch sử học tập"
              disabled={dangTai || (!danhSachHocKy.length && !coLichSuChuaXacDinh)}
            >
              {danhSachHocKy.map((hk) => (
                <option key={hk.id} value={hk.id}>{hk.ten_hien_thi}</option>
              ))}
              {/* {coLichSuChuaXacDinh && (
                <option value={HOC_KY_CHUA_XAC_DINH}>Chưa xác định học kỳ</option>
              )} */}
              {!danhSachHocKy.length && !coLichSuChuaXacDinh && (
                <option value="">Chưa có học kỳ</option>
              )}
            </select>
          </label>
        </div>

        <div className="history-filters">
          <div className="search-field crud-search-field">
            <span aria-hidden="true">⌕</span>
            <input
              aria-label="Tìm lịch sử môn học"
              placeholder="Tìm mã môn, tên môn hoặc mã lớp…"
              value={tuKhoa}
              onChange={(e) => setTuKhoa(e.target.value)}
            />
            {tuKhoa && (
              <button type="button" className="clear-search" aria-label="Xóa từ khóa" onClick={() => setTuKhoa("")}>×</button>
            )}
          </div>
          <select
            className="filter-select"
            value={locKetQua}
            onChange={(e) => setLocKetQua(e.target.value)}
            aria-label="Lọc theo kết quả"
          >
            <option value="tat_ca">Tất cả kết quả</option>
            <option value="dat">Đạt</option>
            <option value="rot">Rớt</option>
            <option value="cho">Chờ kết quả</option>
          </select>
        </div>

        {dangTai ? (
          <div className="tt-empty-state">Đang tải lịch sử học tập…</div>
        ) : danhSachLoc.length === 0 ? (
          <div className="table-empty">
            {danhSach.length
              ? "Không có kết quả phù hợp với bộ lọc."
              : dangXemChuaXacDinh
                ? "Không có bản ghi nào chưa xác định học kỳ."
                : hocKyChon
                  ? `Chưa có lịch sử học tập trong ${hocKyChon.ten_hien_thi}.`
                  : "Chưa có lịch sử học tập được ghi nhận."}
          </div>
        ) : (
          <div className="table-scroll-region history-table-scroll">
            <table className="data-table history-table">
              <thead>
                <tr><th>STT</th><th>Mã HP</th><th>Tên học phần</th><th>Tín chỉ</th><th>Điểm</th><th>Kết quả</th></tr>
              </thead>
              <tbody>
                {danhSachLoc.map((row, index) => (
                  <tr key={`${row.nguon}-${row.id}`}>
                    <td>{index + 1}</td>
                    <td className="mono">{row.ma_mon || row.lop_hoc_phan_detail?.ma_mon || "—"}</td>
                    <td>
                      <strong>{row.ten_mon || row.lop_hoc_phan_detail?.ten_mon || "—"}</strong>
                      <span className="table-subtext">{row.lop_hoc_phan_detail?.ma_lop || "Nhập trực tiếp"}</span>
                    </td>
                    <td>{row.so_tin_chi || row.lop_hoc_phan_detail?.so_tin_chi || "—"}</td>
                    <td>{row.diem_tong_ket == null ? "—" : Number(row.diem_tong_ket).toFixed(2)}</td>
                    <td>{nhanTrangThai(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
