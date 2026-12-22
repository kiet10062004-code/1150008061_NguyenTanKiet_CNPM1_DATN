import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  layDanhSachMonHoc,
  timToHopThoiKhoaBieuToiUu,
  dangKyLopHocPhan,
  dangKyHangLoat,
  layDanhSachHocKy,
  layThoiKhoaBieuCuaToi,
  layPhuongAnThoiKhoaBieu,
  luuPhuongAnThoiKhoaBieu,
  xoaPhuongAnThoiKhoaBieu,
} from "../api/academicApi";
import TimetableGrid from "../components/TimetableGrid";

const CA_TEN = {
  1: "Ca 1 · 07:00–09:15",
  2: "Ca 2 · 09:30–11:45",
  3: "Ca 3 · 13:00–15:15",
  4: "Ca 4 · 15:30–17:45",
};
const THU_TEN = { 2: "T2", 3: "T3", 4: "T4", 5: "T5", 6: "T6" };
const THU_TEN_DAY_DU = { 2: "Thứ 2", 3: "Thứ 3", 4: "Thứ 4", 5: "Thứ 5", 6: "Thứ 6", 7: "Thứ 7", 8: "Chủ nhật" };
const THU_HOC_TRONG_TUAN = [2, 3, 4, 5, 6];
const CAC_CA = [1, 2, 3, 4];
const NHAN_HOC = { hoc_lai: "Học lại", cai_thien: "Học cải thiện", cho_ket_qua: "Chờ kết quả" };

function conCho(lop) {
  if (lop.da_huy) return false;
  if (typeof lop.con_cho_trong === "boolean") return lop.con_cho_trong;
  return Number(lop.si_so_da_dang_ky || 0) < Number(lop.si_so_toi_da || 0);
}

function cacLopPhuHopNgayThuong(mon) {
  return (mon?.lop_hoc_phan || []).filter((lop) =>
    THU_HOC_TRONG_TUAN.includes(Number(lop.thu)) && conCho(lop)
  );
}

function maMonCuaDangKy(dk) {
  return dk?.lop_hoc_phan_detail?.ma_mon || dk?.ma_mon || "";
}

export default function DangKyMonHoc() {
  const [tab, setTab] = useState("thuong");
  const [danhSachMon, setDanhSachMon] = useState([]);
  const [danhSachDangKy, setDanhSachDangKy] = useState([]);
  const [loi, setLoi] = useState(null);
  const [thongBao, setThongBao] = useState(null);
  const [hocKyDangMo, setHocKyDangMo] = useState(null);
  const [dangTaiDanhSach, setDangTaiDanhSach] = useState(true);

  const [tuKhoaThuong, setTuKhoaThuong] = useState("");
  const [locThuong, setLocThuong] = useState("tat_ca");
  const [chiConCho, setChiConCho] = useState(false);
  const [monDangMo, setMonDangMo] = useState(null);
  const [dangDangKyThuCong, setDangDangKyThuCong] = useState(null);

  const [tuKhoaNhanh, setTuKhoaNhanh] = useState("");
  const [monDaChonThuatToan, setMonDaChonThuatToan] = useState([]);
  const [oKhongMuon, setOKhongMuon] = useState([]);
  const [uuTienBuoi, setUuTienBuoi] = useState("");
  const [ketQua, setKetQua] = useState(null);
  const [cacPhuongAn, setCacPhuongAn] = useState([]);
  const [phuongAnChon, setPhuongAnChon] = useState(0);
  const [dangTim, setDangTim] = useState(false);
  const [dangXacNhan, setDangXacNhan] = useState(false);
  const [trangThaiGiai, setTrangThaiGiai] = useState(null);
  const [phuongAnDaLuu, setPhuongAnDaLuu] = useState([]);
  const [dangTaiPhuongAn, setDangTaiPhuongAn] = useState(false);
  const [dangLuuPhuongAn, setDangLuuPhuongAn] = useState(false);

  async function taiLaiDanhSachMon() {
    setDangTaiDanhSach(true);
    try {
      setDanhSachMon(await layDanhSachMonHoc());
    } catch (err) {
      setLoi(err.message || "Không tải được danh sách môn học.");
    } finally {
      setDangTaiDanhSach(false);
    }
  }

  async function taiLaiDangKy() {
    try {
      setDanhSachDangKy(await layThoiKhoaBieuCuaToi());
    } catch (err) {
      setLoi((cu) => cu || err.message || "Không tải được danh sách lớp đã đăng ký.");
    }
  }

  async function taiPhuongAnDaLuu() {
    setDangTaiPhuongAn(true);
    try {
      setPhuongAnDaLuu(await layPhuongAnThoiKhoaBieu());
    } catch (err) {
      setLoi((cu) => cu || err.message || "Không tải được các phương án đã lưu.");
    } finally {
      setDangTaiPhuongAn(false);
    }
  }

  useEffect(() => {
    taiLaiDanhSachMon();
    layDanhSachHocKy()
      .then((ds) => setHocKyDangMo(ds.find((hk) => hk.dang_mo_dang_ky) || null))
      .catch((err) => setLoi((cu) => cu || err.message));
    taiLaiDangKy();
    taiPhuongAnDaLuu();
  }, []);

  const dangKyHieuLuc = useMemo(
    () => danhSachDangKy.filter((dk) => !dk?.lop_hoc_phan_detail?.da_huy),
    [danhSachDangKy]
  );
  const maMonDaDangKy = useMemo(
    () => new Set(dangKyHieuLuc.map(maMonCuaDangKy).filter(Boolean)),
    [dangKyHieuLuc]
  );
  const oLichDangKy = useMemo(
    () => new Set(dangKyHieuLuc.map((dk) => {
      const lop = dk?.lop_hoc_phan_detail;
      return lop && lop.thu != null && lop.ca != null ? `${lop.thu}-${lop.ca}` : null;
    }).filter(Boolean)),
    [dangKyHieuLuc]
  );
  const tinChiDaDangKy = useMemo(
    () => dangKyHieuLuc.reduce((sum, dk) => sum + Number(dk?.lop_hoc_phan_detail?.so_tin_chi || 0), 0),
    [dangKyHieuLuc]
  );
  const gioiHanTinChi = Number(hocKyDangMo?.tin_chi_toi_da || 0);
  const tinChiConLai = Math.max(0, gioiHanTinChi - tinChiDaDangKy);

  const danhSachMonLocThuong = useMemo(() => {
    const q = tuKhoaThuong.trim().toLocaleLowerCase("vi");
    return danhSachMon.filter((mon) => {
      const matchSearch = !q || `${mon.ma_mon || ""} ${mon.ten_mon || ""}`.toLocaleLowerCase("vi").includes(q);
      const soLopMo = (mon.lop_hoc_phan || []).filter(conCho).length;
      const matchAvailable = !chiConCho || soLopMo > 0;
      const matchStatus = locThuong === "tat_ca" ||
        (locThuong === "con_cho" ? soLopMo > 0 : mon.trang_thai_hoc === locThuong);
      return matchSearch && matchAvailable && matchStatus;
    });
  }, [danhSachMon, tuKhoaThuong, chiConCho, locThuong]);

  const danhSachMonLocNhanh = useMemo(() => {
    const q = tuKhoaNhanh.trim().toLocaleLowerCase("vi");
    return danhSachMon.filter((mon) =>
      !q || `${mon.ma_mon || ""} ${mon.ten_mon || ""}`.toLocaleLowerCase("vi").includes(q)
    );
  }, [danhSachMon, tuKhoaNhanh]);

  const tongTinChiThuatToan = useMemo(
    () => danhSachMon
      .filter((mon) => monDaChonThuatToan.includes(mon.ma_mon))
      .reduce((tong, mon) => tong + Number(mon.so_tin_chi || 0), 0),
    [danhSachMon, monDaChonThuatToan]
  );

  function xoaKetQuaCu() {
    setKetQua(null);
    setCacPhuongAn([]);
    setPhuongAnChon(0);
    setTrangThaiGiai(null);
  }

  async function xuLyDangKyThuCong(lop, mon) {
    if (!conCho(lop) || maMonDaDangKy.has(mon.ma_mon)) return;
    if (mon.trang_thai_hoc === "cho_ket_qua") {
      setLoi(`Môn ${mon.ten_mon} đang chờ cập nhật kết quả, vui lòng kiểm tra với cán bộ đào tạo trước khi đăng ký lại.`);
      return;
    }
    if (gioiHanTinChi && tinChiDaDangKy + Number(mon.so_tin_chi || 0) > gioiHanTinChi) {
      setLoi(`Đăng ký môn này sẽ vượt giới hạn ${gioiHanTinChi} tín chỉ của học kỳ.`);
      return;
    }
    if (!window.confirm(`Đăng ký lớp ${lop.ma_lop} – ${mon.ten_mon} (${mon.so_tin_chi} tín chỉ)?`)) return;
    setDangDangKyThuCong(lop.id);
    setLoi(null);
    setThongBao(null);
    try {
      await dangKyLopHocPhan(lop.id);
      setThongBao(`Đăng ký thành công lớp ${lop.ma_lop} – ${mon.ten_mon}.`);
      await Promise.all([taiLaiDanhSachMon(), taiLaiDangKy()]);
    } catch (err) {
      setLoi(err.message);
    } finally {
      setDangDangKyThuCong(null);
    }
  }

  function toggleMonThuatToan(mon) {
    setThongBao(null);
    if (monDaChonThuatToan.includes(mon.ma_mon)) {
      setLoi(null);
      xoaKetQuaCu();
      setMonDaChonThuatToan((prev) => prev.filter((ma) => ma !== mon.ma_mon));
      return;
    }
    if (maMonDaDangKy.has(mon.ma_mon)) {
      setLoi("Môn này đã có trong thời khóa biểu hiện tại.");
      return;
    }
    if (mon.trang_thai_hoc === "cho_ket_qua") {
      setLoi(`Môn ${mon.ten_mon} đang chờ cập nhật kết quả.`);
      return;
    }
    if (!cacLopPhuHopNgayThuong(mon).length) {
      setLoi(`Môn ${mon.ten_mon} không có lớp còn chỗ từ Thứ 2 đến Thứ 6.`);
      return;
    }
    const tinChiMoi = monDaChonThuatToan.reduce((sum, ma) => {
      const daChon = danhSachMon.find((item) => item.ma_mon === ma);
      return sum + Number(daChon?.so_tin_chi || 0);
    }, 0) + Number(mon.so_tin_chi || 0);
    if (gioiHanTinChi && tinChiDaDangKy + tinChiMoi > gioiHanTinChi) {
      setLoi(`Bạn chỉ còn ${tinChiConLai} tín chỉ có thể đăng ký trong học kỳ này.`);
      return;
    }
    setLoi(null);
    xoaKetQuaCu();
    setMonDaChonThuatToan((prev) => prev.includes(mon.ma_mon) ? prev : [...prev, mon.ma_mon]);
  }

  function toggleO(thu, ca) {
    xoaKetQuaCu();
    setLoi(null);
    setOKhongMuon((prev) => {
      const daCo = prev.some((o) => o.thu === thu && o.ca === ca);
      return daCo ? prev.filter((o) => !(o.thu === thu && o.ca === ca)) : [...prev, { thu, ca }];
    });
  }

  async function xuLyTimLichToiUu() {
    if (!monDaChonThuatToan.length) {
      setLoi("Hãy chọn ít nhất một môn trước khi tạo thời khóa biểu.");
      return;
    }
    setDangTim(true);
    setLoi(null);
    setThongBao(null);
    xoaKetQuaCu();
    try {
      const kq = await timToHopThoiKhoaBieuToiUu(monDaChonThuatToan, oKhongMuon, uuTienBuoi || null);
      if (kq.cac_phuong_an && kq.cac_phuong_an.length > 0) {
        setTrangThaiGiai(kq.trang_thai || null);
        setCacPhuongAn(kq.cac_phuong_an);
        setPhuongAnChon(0);
        setKetQua(kq.cac_phuong_an[0].lop);
      } else {
        setLoi(kq.chi_tiet || "Không tìm được tổ hợp phù hợp với các môn và điều kiện đã chọn.");
      }
    } catch (err) {
      setLoi(err.message);
    } finally {
      setDangTim(false);
    }
  }

  async function xuLyLuuPhuongAn() {
    const cacLop = Object.values(ketQua || {}).filter((lop) => lop?.id != null);
    if (!cacLop.length) return;
    const ten = window.prompt("Đặt tên cho phương án thời khóa biểu:", `Phương án ${phuongAnDaLuu.length + 1}`);
    if (ten == null) return;
    if (!ten.trim()) {
      setLoi("Tên phương án không được để trống.");
      return;
    }
    setDangLuuPhuongAn(true);
    setLoi(null);
    setThongBao(null);
    try {
      await luuPhuongAnThoiKhoaBieu(ten.trim(), cacLop.map((lop) => lop.id));
      await taiPhuongAnDaLuu();
      setThongBao(`Đã lưu phương án “${ten.trim()}”. Lưu phương án chưa đăng ký các lớp.`);
    } catch (err) {
      setLoi(err.message || "Không lưu được phương án.");
    } finally {
      setDangLuuPhuongAn(false);
    }
  }

  function xuLyDungPhuongAnDaLuu(pa) {
    if (!pa.hieu_luc) {
      setLoi(`Phương án “${pa.ten_phuong_an}” không còn hợp lệ (${pa.hoc_ky_hien_thi || "học kỳ cũ"}); có thể do học kỳ đã đóng, lớp bị hủy/hết chỗ hoặc điều kiện đăng ký thay đổi. Hãy xếp thời khóa biểu mới.`);
      return;
    }
    const cacMaMon = Object.keys(pa.lop || {});
    setMonDaChonThuatToan(cacMaMon);
    setKetQua(pa.lop);
    setCacPhuongAn([{ lop: pa.lop, so_ngay: pa.so_ngay, so_khoang_trong: pa.so_khoang_trong }]);
    setPhuongAnChon(0);
    setTrangThaiGiai("SAVED");
    setLoi(null);
    setThongBao(`Đang xem phương án đã lưu “${pa.ten_phuong_an}”. Bạn vẫn cần xác nhận đăng ký riêng.`);
  }

  async function xuLyXoaPhuongAnDaLuu(pa) {
    if (!window.confirm(`Xóa phương án “${pa.ten_phuong_an}”? Thao tác này không hủy các lớp đã đăng ký.`)) return;
    try {
      await xoaPhuongAnThoiKhoaBieu(pa.id);
      await taiPhuongAnDaLuu();
    } catch (err) {
      setLoi(err.message || "Không xóa được phương án.");
    }
  }

  async function xuLyXacNhanDangKy() {
    const cacLop = Object.values(ketQua || {}).filter((lop) => lop?.id != null);
    if (!cacLop.length) {
      setLoi("Chưa có phương án hợp lệ để đăng ký.");
      return;
    }
    const tomTat = cacLop.map((lop) => `${lop.ten_mon || lop.ma_mon} (${lop.ma_lop})`).join("\n");
    if (!window.confirm(`Xác nhận đăng ký ${cacLop.length} lớp?\n\n${tomTat}\n\nHệ thống sẽ kiểm tra lại điều kiện trước khi lưu.`)) return;
    setDangXacNhan(true);
    setLoi(null);
    setThongBao(null);
    try {
      await dangKyHangLoat(cacLop.map((lop) => lop.id));
      setThongBao(`Đăng ký thành công ${cacLop.length} lớp theo phương án đã chọn.`);
      setKetQua(null);
      setCacPhuongAn([]);
      setMonDaChonThuatToan([]);
      await Promise.all([taiLaiDanhSachMon(), taiLaiDangKy(), taiPhuongAnDaLuu()]);
    } catch (err) {
      setLoi(err.message);
    } finally {
      setDangXacNhan(false);
    }
  }

  return (
    <div className="app-shell registration-page">
      <div className="page-header registration-heading">
        <div>
          <h1>Đăng ký môn học</h1>
        </div>
        <div className="registration-term">
          <span className="status-dot" />
          <div>
            <strong>{hocKyDangMo?.ten_hien_thi || "Chưa có học kỳ mở đăng ký"}</strong>
            <span>{hocKyDangMo ? `Đã đăng ký ${tinChiDaDangKy}/${hocKyDangMo.tin_chi_toi_da} tín chỉ` : "Liên hệ cán bộ đào tạo nếu cần hỗ trợ"}</span>
          </div>
        </div>
      </div>

      <div className="tab-switcher registration-tabs" role="tablist" aria-label="Cách đăng ký">
        <button type="button" role="tab" aria-selected={tab === "thuong"} className={"tab-btn" + (tab === "thuong" ? " active" : "")} onClick={() => setTab("thuong")}>
           Đăng ký lớp học
        </button>
        <button type="button" role="tab" aria-selected={tab === "nhanh"} className={"tab-btn" + (tab === "nhanh" ? " active" : "")} onClick={() => setTab("nhanh")}>
           Gợi ý thời khóa biểu
        </button>
      </div>

      {loi && <div className="alert registration-alert" role="alert">{loi}</div>}
      {thongBao && (
        <div className="alert success registration-alert" role="status">
          {thongBao} <Link to="/thoi-khoa-bieu-cua-toi">Xem thời khóa biểu →</Link>
        </div>
      )}

      {tab === "thuong" && (
        <section className="panel registration-panel">
          <div className="registration-panel-heading">
            <div>
              <h2>Danh sách môn học</h2>
            </div>
            <div className="result-count">{danhSachMonLocThuong.length} / {danhSachMon.length} môn</div>
          </div>

          <div className="course-filters">
            <div className="search-field">
              <span aria-hidden="true">⌕</span>
              <input
                className="search-box"
                aria-label="Tìm theo mã hoặc tên môn học"
                placeholder="Tìm theo mã hoặc tên môn học…"
                value={tuKhoaThuong}
                onChange={(e) => setTuKhoaThuong(e.target.value)}
              />
              {tuKhoaThuong && <button type="button" className="clear-search" onClick={() => setTuKhoaThuong("")} aria-label="Xóa từ khóa">×</button>}
            </div>
            <select className="filter-select" value={locThuong} onChange={(e) => setLocThuong(e.target.value)} aria-label="Lọc trạng thái môn học">
              <option value="tat_ca">Tất cả</option>
              <option value="con_cho">Có lớp còn chỗ</option>
              <option value="hoc_lai">Môn học lại</option>
            </select>
            <label className="filter-check">
              <input type="checkbox" checked={chiConCho} onChange={(e) => setChiConCho(e.target.checked)} />
              Chỉ hiện môn còn chỗ
            </label>
          </div>

          <div className="course-list-scroll" aria-live="polite">
            {dangTaiDanhSach ? (
              <div className="tt-empty-state">Đang tải danh sách môn học…</div>
            ) : danhSachMonLocThuong.length === 0 ? (
              <div className="empty-filter-state">
                <strong>Không tìm thấy môn phù hợp</strong>
                <span>Thử từ khóa khác hoặc bỏ bớt bộ lọc.</span>
                <button type="button" className="btn-secondary" onClick={() => { setTuKhoaThuong(""); setLocThuong("tat_ca"); setChiConCho(false); }}>Xóa bộ lọc</button>
              </div>
            ) : danhSachMonLocThuong.map((mon) => {
              const lopList = mon.lop_hoc_phan || [];
              const lopConCho = lopList.filter(conCho).length;
              const daDangKy = maMonDaDangKy.has(mon.ma_mon);
              const dangMo = monDangMo === mon.id;
              return (
                <article key={mon.id} className={"course-accordion" + (dangMo ? " expanded" : "")}>
                  <button type="button" className="course-summary-row" aria-expanded={dangMo} onClick={() => setMonDangMo(dangMo ? null : mon.id)}>
                    <span className="course-code">{mon.ma_mon}</span>
                    <span className="course-summary-main">
                      <strong>{mon.ten_mon}</strong>
                      <span className="course-submeta">
                        <span>{mon.so_tin_chi} tín chỉ</span>
                        {NHAN_HOC[mon.trang_thai_hoc] && <span className={"chip" + (mon.trang_thai_hoc === "hoc_lai" ? " learning-status-warning" : "")}>{NHAN_HOC[mon.trang_thai_hoc]}</span>}
                        {daDangKy && <span className="chip registered-chip">Đã đăng ký</span>}
                      </span>
                    </span>
                    <span className={"course-availability" + (lopConCho ? " has-seats" : " no-seats")}>
                      {/* <strong>{lopConCho}</strong><span>/{lopList.length} lớp còn chỗ</span> */}
                    </span>
                    <span className="course-expand" aria-hidden="true">{dangMo ? "−" : "+"}</span>
                  </button>
                  {dangMo && (
                    <div className="section-table-wrap">
                      {mon.trang_thai_hoc === "cho_ket_qua" && <div className="inline-note warning-note">Môn đang chờ cập nhật kết quả. Hãy xác nhận với cán bộ đào tạo trước khi đăng ký lại.</div>}
                      {lopList.length === 0 ? <p className="table-empty">Môn này chưa có lớp trong học kỳ đang mở.</p> : (
                        <table className="course-section-table">
                          <thead><tr><th>Lớp học phần</th><th>Lịch học</th><th>Giảng viên / phòng</th><th>Sĩ số</th><th>Trạng thái</th><th /></tr></thead>
                          <tbody>
                            {lopList.map((lop) => {
                              const open = conCho(lop);
                              const trungLich = !lop.da_huy && oLichDangKy.has(`${lop.thu}-${lop.ca}`);
                              const daDangKyMon = daDangKy;
                              const soDaDK = Number(lop.si_so_da_dang_ky || 0);
                              const siSoToiDa = Number(lop.si_so_toi_da || 0);
                              const tiLe = siSoToiDa > 0 ? Math.min(100, Math.round(soDaDK / siSoToiDa * 100)) : 0;
                              return (
                                <tr key={lop.id}>
                                  <td><strong className="mono">{lop.ma_lop}</strong></td>
                                  <td><strong>{THU_TEN_DAY_DU[Number(lop.thu)] || `Thứ ${lop.thu}`}</strong><span className="table-subtext">{CA_TEN[lop.ca] || `Ca ${lop.ca}`}</span></td>
                                  <td><span>{lop.ten_giang_vien || "Chưa phân công"}</span><span className="table-subtext">{lop.ten_phong ? `Phòng ${lop.ten_phong}` : "Chưa xếp phòng"}</span></td>
                                  <td className="seats-cell"><strong>{soDaDK}/{siSoToiDa || "—"}</strong><span className="seat-track"><span style={{ width: `${tiLe}%` }} /></span></td>
                                  <td><span className={"status-pill " + (lop.da_huy ? "status-cancelled" : daDangKyMon ? "status-open" : trungLich ? "status-conflict" : open ? "status-open" : "status-full")}>{lop.da_huy ? "Đã hủy" : daDangKyMon ? "Đã đăng ký môn" : trungLich ? "Trùng lịch" : open ? "Còn chỗ" : "Đã đầy"}</span></td>
                                  <td className="course-action-cell">
                                    <button type="button" className="btn-enroll" disabled={!open || daDangKyMon || trungLich || dangDangKyThuCong === lop.id || !hocKyDangMo || mon.trang_thai_hoc === "cho_ket_qua"} onClick={() => xuLyDangKyThuCong(lop, mon)}>
                                      {dangDangKyThuCong === lop.id ? "Đang đăng ký…" : daDangKyMon ? "Đã đăng ký môn" : lop.da_huy ? "Lớp đã hủy" : trungLich ? "Trùng lịch" : !open ? "Hết chỗ" : mon.trang_thai_hoc === "cho_ket_qua" ? "Chờ kết quả" : "Đăng ký"}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                      {daDangKy && <div className="inline-note">Bạn đã đăng ký môn này trong học kỳ hiện tại. Nếu muốn đổi lớp, cần hủy lớp đang đăng ký trước.</div>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {tab === "nhanh" && (
        <div className="planner-layout">
          <aside className="panel planner-controls">
            <div className="panel-step-heading"><h2>Chọn môn học</h2></div>
            <input className="search-box planner-search" aria-label="Tìm môn để xếp thời khóa biểu" placeholder="Tìm môn học…" value={tuKhoaNhanh} onChange={(e) => setTuKhoaNhanh(e.target.value)} />
            <div className="planner-course-list">
              {danhSachMonLocNhanh.map((mon) => {
                const daDangKy = maMonDaDangKy.has(mon.ma_mon);
                const duocChon = monDaChonThuatToan.includes(mon.ma_mon);
                const cacLopPhuHop = cacLopPhuHopNgayThuong(mon);
                const biKhoa = daDangKy || mon.trang_thai_hoc === "cho_ket_qua" || cacLopPhuHop.length === 0;
                return (
                  <label key={mon.id} className={"planner-course-option" + (duocChon ? " selected" : "") + (daDangKy ? " already-registered" : (biKhoa ? " unavailable" : ""))}>
                    <input type="checkbox" checked={duocChon} disabled={biKhoa} onChange={() => toggleMonThuatToan(mon)} />
                    <span className="planner-course-name">
                      <strong>{mon.ten_mon}</strong>
                      <small>{mon.ma_mon}{daDangKy ? " · Đã đăng ký" : mon.trang_thai_hoc === "cho_ket_qua" ? " · Chờ kết quả" : ""}</small>
                      <span className="planner-course-sessions">
                        {cacLopPhuHop.length ? cacLopPhuHop.map((lop) => (
                          <span key={lop.id} className="planner-session-line" title={`Lớp ${lop.ma_lop} · ${THU_TEN_DAY_DU[Number(lop.thu)] || `Thứ ${lop.thu}`} · ${CA_TEN[Number(lop.ca)]}`}>
                            {THU_TEN_DAY_DU[Number(lop.thu)] || `Thứ ${lop.thu}`} · {CA_TEN[Number(lop.ca)] || `Ca ${lop.ca}`} · {lop.ma_lop}
                          </span>
                        )) : <span className="planner-no-session">Không có lớp còn chỗ từ T2–T6</span>}
                      </span>
                    </span>
                    <span className="credit">{mon.so_tin_chi} TC</span>
                  </label>
                );
              })}
              {danhSachMonLocNhanh.length === 0 && <p className="table-empty">Không tìm thấy môn phù hợp.</p>}
            </div>

            <div className="credit-summary">
              <div><span>Đã đăng ký</span><strong>{tinChiDaDangKy} TC</strong></div>
              <div><span>Đang chọn</span><strong>{tongTinChiThuatToan} TC</strong></div>
              <div><span>Còn lại</span><strong>{Math.max(0, tinChiConLai - tongTinChiThuatToan)} TC</strong></div>
            </div>
            {monDaChonThuatToan.length > 0 && (
              <div className="selected-subjects" aria-label="Các môn đã chọn">
                {danhSachMon.filter((m) => monDaChonThuatToan.includes(m.ma_mon)).map((mon) => (
                  <button key={mon.ma_mon} type="button" className="selected-subject-chip" onClick={() => toggleMonThuatToan(mon)} title="Bỏ chọn môn này">
                    {mon.ma_mon} <span aria-hidden="true">×</span>
                  </button>
                ))}
              </div>
            )}
            <div className="planner-divider" />

            <div className="panel-step-heading">
              <h2>Ưu tiên buổi học</h2>
            </div>

            <div className="field">
              <label htmlFor="uu-tien-buoi">
                Chọn buổi học mong muốn
              </label>

              <select
                id="uu-tien-buoi"
                className="filter-select"
                value={uuTienBuoi}
                onChange={(e) => {
                  setUuTienBuoi(e.target.value);
                  setLoi(null);
                  xoaKetQuaCu();
                }}
              >
                <option value="">Không ưu tiên</option>
                <option value="sang">Ưu tiên buổi sáng</option>
                <option value="chieu">Ưu tiên buổi chiều</option>
              </select>

            </div>

            <div className="planner-divider" />

            <div className="panel-step-heading">
              <h2>Khung giờ muốn tránh</h2>
            </div>
            <div className="slot-grid" role="group" aria-label="Chọn các ca không muốn học">
              <div />
              {THU_HOC_TRONG_TUAN.map((thu) => <div key={thu} className="slot-header">{THU_TEN[thu]}</div>)}
              {CAC_CA.map((ca) => (
                <div key={ca} className="slot-row-fragment" style={{ display: "contents" }}>
                  <div className="slot-ca-label">Ca {ca}</div>
                  {THU_HOC_TRONG_TUAN.map((thu) => {
                    const daChon = oKhongMuon.some((o) => o.thu === thu && o.ca === ca);
                    return (
                      <button key={thu} type="button" className={"slot-cell" + (daChon ? " checked" : "")} aria-pressed={daChon} aria-label={`${THU_TEN[thu]}, ca ${ca}${daChon ? ", đã chọn tránh" : ", chưa chọn tránh"}`} onClick={() => toggleO(thu, ca)}>
                        {daChon ? "×" : ""}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="slot-legend"><span className="legend-swatch" /> Ca được đánh dấu sẽ không xuất hiện trong phương án.</div>
            {oKhongMuon.length > 0 && <button type="button" className="text-button" onClick={() => { setOKhongMuon([]); xoaKetQuaCu(); }}>Xóa khung giờ đã chọn</button>}
            <button type="button" className="btn-primary planner-submit" onClick={xuLyTimLichToiUu} disabled={dangTim || monDaChonThuatToan.length === 0 || !hocKyDangMo}>
              {dangTim ? "Đang tạo gợi ý thời khóa biểu…" : "Tạo gợi ý thời khóa biểu"}
            </button>
            {!hocKyDangMo && <p className="inline-note">Hiện chưa có học kỳ mở đăng ký.</p>}
          </aside>

          <section className="panel planner-results">
            {(dangTaiPhuongAn || phuongAnDaLuu.length > 0) && (
              <section className="saved-plans-panel">
                <div className="schedule-panel-heading">
                  <h2>Phương án đã lưu</h2>
                  {!dangTaiPhuongAn && <span className="result-count">{phuongAnDaLuu.length} phương án</span>}
                </div>
                {dangTaiPhuongAn ? (
                  <p className="saved-plan-loading">Đang tải phương án đã lưu…</p>
                ) : (
                  <div className="saved-plan-list">
                    {phuongAnDaLuu.map((pa) => (
                      <div key={pa.id} className="saved-plan-row">
                        <div>
                          <strong>{pa.ten_phuong_an}</strong>
                          <span className="table-subtext">{pa.hoc_ky_hien_thi} · {pa.tong_tin_chi} tín chỉ · {pa.so_ngay} ngày </span>
                          {!pa.hieu_luc && <span className="status-pill status-cancelled">Không còn hợp lệ</span>}
                        </div>
                        <div className="row-actions">
                          <button type="button" className="icon-btn" disabled={!pa.hieu_luc} onClick={() => xuLyDungPhuongAnDaLuu(pa)}>Mở</button>
                          <button type="button" className="icon-btn danger" onClick={() => xuLyXoaPhuongAnDaLuu(pa)}>Xóa</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
            <div className="results-heading">
              <h2>Thời khóa biểu dự kiến</h2>
              {ketQua && <span className="result-count">{cacPhuongAn.length} phương án</span>}
            </div>
            {/* {ketQua && (
              <p className="solver-status-note" role="status">
                {trangThaiGiai === "SAVED"
                  ? "Phương án đã lưu, chưa đăng ký các lớp."
                  : trangThaiGiai === "OPTIMAL" && phuongAnChon === 0
                    ? "Đã tìm được phương án tối ưu."
                    : trangThaiGiai === "OPTIMAL"
                      ? "Phương án thay thế; chưa xác nhận tối ưu."
                      : "Đã tìm được lịch phù hợp, nhưng chưa chứng minh được tối ưu."}
              </p>
            )} */}
            {ketQua && (
              <div className="plan-summary-strip">
                <span><strong>{Object.keys(ketQua).length}</strong> môn</span>
                <span><strong>{tongTinChiThuatToan}</strong> tín chỉ mới</span>
                <span><strong>{cacPhuongAn[phuongAnChon]?.so_ngay ?? "—"}</strong> ngày học/tuần</span>
                {/* <span><strong>{cacPhuongAn[phuongAnChon]?.so_khoang_trong ?? "—"}</strong> ngày trống</span> */}
                {uuTienBuoi && <span><strong>{cacPhuongAn[phuongAnChon]?.so_ca_khong_uu_tien ?? "—"}</strong> ca ngoài buổi ưu tiên</span>}
              </div>
            )}
            <div className="planner-grid-viewport">
              <TimetableGrid ketQua={ketQua} weekdaysOnly thongDiepRong="Chưa có phương án thời khóa biểu." />
            </div>
            {cacPhuongAn.length > 0 && (
              <div className="plan-switcher">
                {cacPhuongAn.map((pa, i) => (
                  <button key={i} type="button" className={"plan-btn" + (i === phuongAnChon ? " active" : "")} aria-pressed={i === phuongAnChon} onClick={() => { setPhuongAnChon(i); setKetQua(pa.lop); }}>
                    <span>Phương án {i + 1}</span>
                    <small>{pa.so_ngay} ngày học · {uuTienBuoi && pa.so_ca_khong_uu_tien != null ? ` · ${pa.so_ca_khong_uu_tien} ca ngoài buổi ưu tiên` : ""}</small>
                  </button>
                ))}
              </div>
            )}
            {ketQua && <div className="planner-confirm-bar"><div><strong>Đăng ký theo thời khóa biểu này</strong></div><div className="planner-confirm-actions"><button type="button" className="btn-secondary" onClick={xuLyLuuPhuongAn} disabled={dangLuuPhuongAn || dangTim}>{dangLuuPhuongAn ? "Đang lưu…" : "Lưu phương án"}</button><button type="button" className="btn-primary" onClick={xuLyXacNhanDangKy} disabled={dangXacNhan || dangTim}>{dangXacNhan ? "Đang xác nhận…" : "Xác nhận đăng ký"}</button></div></div>}
          </section>
        </div>
      )}
    </div>
  );
}
