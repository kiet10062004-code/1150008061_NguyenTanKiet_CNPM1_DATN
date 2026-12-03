import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { layDanhSachHocKy, layThoiKhoaBieuCuaToi, huyDangKy } from "../api/academicApi";
import TimetableGrid from "../components/TimetableGrid";

const CA_TEN = { 1: "Ca 1 · 07:00–09:15", 2: "Ca 2 · 09:30–11:45", 3: "Ca 3 · 13:00–15:15", 4: "Ca 4 · 15:30–17:45" };
const CA_GIO = { 1: ["070000", "091500"], 2: ["093000", "114500"], 3: ["130000", "151500"], 4: ["153000", "174500"] };
const THU_TEN = { 2: "Thứ 2", 3: "Thứ 3", 4: "Thứ 4", 5: "Thứ 5", 6: "Thứ 6", 7: "Thứ 7", 8: "Chủ nhật" };
const lopBiHuy = (dk) => Boolean(dk?.lop_hoc_phan_detail?.da_huy);

function ngayLocal(isoDate) {
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day, 12, 0, 0);
}
function ngayICS(date) {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}
function escapeICS(value) {
  return String(value || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}
function taiICS(danhSachDangKy, hocKy) {
  const start = ngayLocal(hocKy?.ngay_bat_dau);
  const end = ngayLocal(hocKy?.ngay_ket_thuc);
  if (!start || !end || start > end) return false;

  const events = [];
  const cacLop = danhSachDangKy.filter((dk) => !lopBiHuy(dk) && dk.lop_hoc_phan_detail);
  for (const dk of cacLop) {
    const lop = dk.lop_hoc_phan_detail;
    const gio = CA_GIO[Number(lop.ca)];
    if (!gio || !lop.thu) continue;
    const muonDay = Number(lop.thu) === 8 ? 0 : Number(lop.thu) - 1;
    const d = new Date(start);
    while (d.getDay() !== muonDay) d.setDate(d.getDate() + 1);
    while (d <= end) {
      events.push([
        "BEGIN:VEVENT",
        `UID:dk-${dk.id}-${ngayICS(d)}@dang-ky-tin-chi`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")}`,
        `DTSTART;TZID=Asia/Ho_Chi_Minh:${ngayICS(d)}T${gio[0]}`,
        `DTEND;TZID=Asia/Ho_Chi_Minh:${ngayICS(d)}T${gio[1]}`,
        `SUMMARY:${escapeICS(`${lop.ten_mon || lop.ma_mon} (${lop.ma_lop || "Lớp học phần"})`)}`,
        `DESCRIPTION:${escapeICS(`${lop.ma_mon || ""} · ${lop.ten_giang_vien || "Chưa phân công"} · ${lop.ten_phong ? `Phòng ${lop.ten_phong}` : "Chưa xếp phòng"}`)}`,
        `LOCATION:${escapeICS(lop.ten_phong || "")}`,
        "END:VEVENT",
      ].join("\r\n"));
      d.setDate(d.getDate() + 7);
    }
  }
  const calendar = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DATN//Course Registration//VI", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE", "TZID:Asia/Ho_Chi_Minh",
    "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0700", "TZOFFSETTO:+0700", "TZNAME:ICT", "END:STANDARD",
    "END:VTIMEZONE",
    ...events, "END:VCALENDAR", "",
  ].join("\r\n");
  const blob = new Blob([calendar], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `thoi-khoa-bieu-${String(hocKy.id)}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}

export default function ThoiKhoaBieuCuaToi() {
  const [danhSachDangKy, setDanhSachDangKy] = useState([]);
  const [danhSachHocKy, setDanhSachHocKy] = useState([]);
  const [hocKyId, setHocKyId] = useState("");
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState(null);
  const [dangHuy, setDangHuy] = useState(null);
  const [tuKhoa, setTuKhoa] = useState("");

  useEffect(() => {
    let dung = false;
    (async () => {
      try {
        const terms = await layDanhSachHocKy();
        if (dung) return;
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        const selected = terms.find((hk) => hk.dang_mo_dang_ky)
          || terms.find((hk) => hk.ngay_bat_dau && hk.ngay_ket_thuc && hk.ngay_bat_dau <= today && hk.ngay_ket_thuc >= today)
          || terms[0];
        setDanhSachHocKy(terms);
        setHocKyId(selected ? String(selected.id) : "");
        if (!selected) setDangTai(false);
      } catch (err) {
        if (!dung) {
          setLoi(err.message || "Không tải được danh sách học kỳ.");
          setDangTai(false);
        }
      }
    })();
    return () => { dung = true; };
  }, []);

  async function taiDuLieu(hocKy = hocKyId) {
    if (!hocKy) {
      setDanhSachDangKy([]);
      setDangTai(false);
      return;
    }
    setDangTai(true);
    setLoi(null);
    try {
      setDanhSachDangKy(await layThoiKhoaBieuCuaToi(hocKy));
    } catch (err) {
      setLoi(err.message || "Không tải được thời khóa biểu.");
    } finally {
      setDangTai(false);
    }
  }

  useEffect(() => { if (hocKyId) taiDuLieu(hocKyId); }, [hocKyId]);

  async function xuLyHuy(dangKy) {
    const lop = dangKy.lop_hoc_phan_detail;
    const thongDiep = `Bạn có chắc muốn hủy đăng ký lớp ${lop?.ma_lop} – ${lop?.ten_mon}?`;
    if (!window.confirm(thongDiep)) return;
    setDangHuy(dangKy.id);
    setLoi(null);
    try {
      await huyDangKy(dangKy.id);
      await taiDuLieu(hocKyId);
    } catch (err) {
      setLoi(err.message);
    } finally {
      setDangHuy(null);
    }
  }

  const danhSachLoc = useMemo(() => {
    const q = tuKhoa.trim().toLocaleLowerCase("vi");
    return danhSachDangKy.filter((dk) => {
      const lop = dk.lop_hoc_phan_detail || {};
      const trangThai = lopBiHuy(dk) ? "lớp đã hủy" : "đã đăng ký đang học";
      return !q || `${lop.ma_mon || ""} ${lop.ten_mon || ""} ${lop.ma_lop || ""} ${lop.ten_giang_vien || ""} ${lop.ten_phong || ""} ${trangThai}`.toLocaleLowerCase("vi").includes(q);
    });
  }, [danhSachDangKy, tuKhoa]);

  const dangKyHieuLuc = danhSachDangKy.filter((dk) => !lopBiHuy(dk));
  const soLopDaHuy = danhSachDangKy.filter(lopBiHuy).length;
  const ketQuaChoGrid = {};
  dangKyHieuLuc.forEach((dk) => {
    const lop = dk.lop_hoc_phan_detail;
    if (lop) ketQuaChoGrid[`lop-${lop.id || dk.id}`] = lop;
  });
  const tongTinChi = dangKyHieuLuc.reduce((tong, dk) => tong + Number(dk.lop_hoc_phan_detail?.so_tin_chi || 0), 0);
  const soNgayHoc = new Set(dangKyHieuLuc.map((dk) => dk.lop_hoc_phan_detail?.thu).filter(Boolean)).size;
  const hocKyChon = danhSachHocKy.find((hk) => String(hk.id) === String(hocKyId));

  function xuLyXuatICS() {
    if (!danhSachDangKy.some((dk) => !lopBiHuy(dk) && dk.lop_hoc_phan_detail)) {
      setLoi("Không có lớp học hợp lệ để xuất lịch trong học kỳ này.");
      return;
    }
    if (!taiICS(danhSachDangKy, hocKyChon)) {
      setLoi("Hãy nhập ngày bắt đầu và kết thúc hợp lệ cho học kỳ trước khi xuất lịch.");
    } else {
      setLoi(null);
    }
  }

  return (
    <div className="app-shell schedule-page">
      <div className="page-header">
        <div><h1>Thời khóa biểu của tôi</h1></div>
        <div className="schedule-summary"><span><strong>{dangKyHieuLuc.length}</strong> lớp đang học</span><span><strong>{tongTinChi}</strong> tín chỉ đã đăng ký</span><span><strong>{soNgayHoc}</strong> ngày học</span>{soLopDaHuy > 0 && <span className="summary-warning"><strong>{soLopDaHuy}</strong> lớp đã hủy</span>}</div>
      </div>

      {loi && <div className="alert" role="alert" style={{ marginBottom: 14 }}>{loi}</div>}

      <section className="panel schedule-grid-panel">
        <div className="schedule-panel-heading">
          <div><p className="hint">{hocKyChon?.ten_hien_thi || "Chọn học kỳ để xem lịch"}</p></div>
          <div className="crud-toolbar-actions">
            <label className="field-inline-label">Học kỳ
              <select value={hocKyId} onChange={(e) => setHocKyId(e.target.value)} aria-label="Chọn học kỳ xem thời khóa biểu">
                {danhSachHocKy.map((hk) => <option key={hk.id} value={hk.id}>{hk.ten_hien_thi}</option>)}
              </select>
            </label>
            {/* <button type="button" className="btn-secondary" onClick={() => taiDuLieu(hocKyId)} disabled={dangTai}>{dangTai ? "Đang tải…" : "↻ Làm mới"}</button> */}
          </div>
        </div>
        {dangTai ? <div className="tt-empty-state">Đang tải thời khóa biểu…</div> : (
          <div className="schedule-grid-viewport">
            <TimetableGrid ketQua={Object.keys(ketQuaChoGrid).length ? ketQuaChoGrid : null} thongDiepRong="Không có lớp đăng ký trong học kỳ này." />
          </div>
        )}
      </section>

      <section className="panel schedule-courses-panel">
        <div className="schedule-panel-heading"><div><h2>Lớp đã đăng ký</h2><p className="hint">{hocKyChon?.da_xu_ly_dong || (hocKyChon?.gio_dong_dang_ky && new Date(hocKyChon.gio_dong_dang_ky).getTime() < Date.now()) ? "Học kỳ đã chốt; không thể hủy đăng ký." : hocKyChon?.gio_dong_dang_ky ? `Có thể hủy đăng ký đến ${new Date(hocKyChon.gio_dong_dang_ky).toLocaleString("vi-VN", { dateStyle: "medium", timeStyle: "short" })}.` : "Thời hạn hủy đăng ký chưa được cấu hình cho học kỳ này."}</p></div><span className="result-count">{danhSachLoc.length} / {danhSachDangKy.length} lớp</span></div>
        <div className="schedule-list-toolbar">
          <div className="search-field schedule-search"><span aria-hidden="true">⌕</span><input aria-label="Tìm lớp đã đăng ký" value={tuKhoa} onChange={(e) => setTuKhoa(e.target.value)} placeholder="Tìm theo mã môn, tên môn, mã lớp, giảng viên…" />{tuKhoa && <button type="button" className="clear-search" aria-label="Xóa tìm kiếm" onClick={() => setTuKhoa("")}>×</button>}</div>
          <Link className="schedule-register-link" to="/dang-ky">+ Đăng ký thêm môn</Link>
        </div>

        {dangTai ? <div className="tt-empty-state">Đang tải danh sách lớp…</div> : danhSachLoc.length === 0 ? (
          <div className="empty-filter-state"><strong>{danhSachDangKy.length ? "Không tìm thấy lớp phù hợp" : "Bạn chưa đăng ký lớp học phần nào"}</strong><span>{danhSachDangKy.length ? "Thử từ khóa khác để tìm lớp." : "Tìm môn học và tạo thời khóa biểu dự kiến trước khi đăng ký."}</span>{!danhSachDangKy.length && <Link className="btn-primary schedule-start-link" to="/dang-ky">Đi đến đăng ký môn học</Link>}</div>
        ) : (
          <div className="schedule-list-scroll">
            <table className="schedule-course-table">
              <thead><tr><th>Môn học</th><th>Lớp</th><th>Lịch học</th><th>Giảng viên / phòng</th><th>Tín chỉ</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>{danhSachLoc.map((dk) => {
                const lop = dk.lop_hoc_phan_detail || {};
                const daHuy = Boolean(lop.da_huy);
                return <tr key={dk.id} className={daHuy ? "schedule-course-cancelled" : ""}>
                  <td><strong>{lop.ten_mon || "Môn học"}</strong><span className="table-subtext">{lop.ma_mon || "—"}</span></td>
                  <td className="mono">{lop.ma_lop || "—"}</td>
                  <td><strong>{THU_TEN[lop.thu] || "—"}</strong><span className="table-subtext">{CA_TEN[lop.ca] || "—"}</span></td>
                  <td><span>{lop.ten_giang_vien || "Chưa phân công"}</span><span className="table-subtext">{lop.ten_phong ? `Phòng ${lop.ten_phong}` : "Chưa xếp phòng"}</span></td>
                  <td>{lop.so_tin_chi ?? "—"}</td>
                  <td>{daHuy ? <span className="status-pill status-cancelled">Lớp đã hủy</span> : dk.da_dat === true ? <span className="status-pill status-open">Đã đạt</span> : dk.da_dat === false ? <span className="status-pill status-full">Rớt</span> : dk.co_the_huy ? <span className="status-pill status-open">Đã đăng ký</span> : <span className="status-pill status-closed">Học kỳ đã chốt</span>}</td>
                  <td className="schedule-action-cell">{daHuy ? <span className="muted-label" title="Liên hệ cán bộ nếu cần xử lý lớp bị hủy.">Liên hệ cán bộ</span> : dk.co_the_huy ? <button type="button" className="icon-btn danger" onClick={() => xuLyHuy(dk)} disabled={dangHuy === dk.id}>{dangHuy === dk.id ? "Đang hủy…" : "Hủy đăng ký"}</button> : <span className="muted-label">Không thể hủy</span>}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
