import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  layDanhSachHocKy,
  layLichDayCuaToi,
} from "../api/academicApi";
import TimetableGrid from "../components/TimetableGrid";

const CA_TEN = {
  1: "Ca 1 · 07:00–09:15",
  2: "Ca 2 · 09:30–11:45",
  3: "Ca 3 · 13:00–15:15",
  4: "Ca 4 · 15:30–17:45",
};

const THU_TEN = {
  2: "Thứ 2",
  3: "Thứ 3",
  4: "Thứ 4",
  5: "Thứ 5",
  6: "Thứ 6",
  7: "Thứ 7",
  8: "Chủ nhật",
};

function soSanhHocKyMoiNhat(a, b) {
  const namA = Number(String(a.nam_hoc || "").match(/\d{4}/)?.[0] || 0);
  const namB = Number(String(b.nam_hoc || "").match(/\d{4}/)?.[0] || 0);

  if (namA !== namB) {
    return namB - namA;
  }

  const loaiA = Number(a.loai || 0);
  const loaiB = Number(b.loai || 0);

  if (loaiA !== loaiB) {
    return loaiB - loaiA;
  }

  const ngayA = String(a.ngay_ket_thuc || a.ngay_bat_dau || "");
  const ngayB = String(b.ngay_ket_thuc || b.ngay_bat_dau || "");

  if (ngayA !== ngayB) {
    return ngayB.localeCompare(ngayA);
  }

  return Number(b.id || 0) - Number(a.id || 0);
}

export default function LichDayCuaToi() {
  const navigate = useNavigate();

  const [danhSachLop, setDanhSachLop] = useState([]);
  const [danhSachHocKy, setDanhSachHocKy] = useState([]);
  const [hocKyId, setHocKyId] = useState("");

  const [dangTaiHocKy, setDangTaiHocKy] = useState(true);
  const [dangTai, setDangTai] = useState(false);

  const [loi, setLoi] = useState(null);
  const [tuKhoa, setTuKhoa] = useState("");

  const requestIdRef = useRef(0);

  // Chuyển sang trang nhập điểm của lớp được chọn.
  function xemDanhSachSinhVien(lop) {
    if (!lop?.id) {
      setLoi("Không xác định được lớp học phần cần nhập điểm.");
      return;
    }

    navigate(`/nhap-diem?lop=${encodeURIComponent(lop.id)}`);
  }

  // Tải danh sách học kỳ khi mở trang.
  useEffect(() => {
    let conHieuLuc = true;

    async function khoiTao() {
      setDangTaiHocKy(true);
      setLoi(null);

      try {
        const data = await layDanhSachHocKy();

        if (!conHieuLuc) return;

        const terms = (Array.isArray(data) ? [...data] : []).sort(
          soSanhHocKyMoiNhat
        );

        setDanhSachHocKy(terms);

        if (terms.length > 0) {
          // Mặc định chọn học kỳ mới nhất.
          setHocKyId(String(terms[0].id));
        } else {
          setHocKyId("");
          setDanhSachLop([]);
          setDangTai(false);
        }
      } catch (err) {
        if (conHieuLuc) {
          setLoi(err.message || "Không tải được danh sách học kỳ.");
          setDanhSachHocKy([]);
          setDanhSachLop([]);
        }
      } finally {
        if (conHieuLuc) {
          setDangTaiHocKy(false);
        }
      }
    }

    khoiTao();

    return () => {
      conHieuLuc = false;
    };
  }, []);

  // Tải lịch giảng dạy khi học kỳ được chọn thay đổi.
  useEffect(() => {
    const requestId = ++requestIdRef.current;
    let conHieuLuc = true;

    async function taiDuLieu() {
      if (!hocKyId) {
        setDanhSachLop([]);
        setDangTai(false);
        return;
      }

      setDangTai(true);
      setLoi(null);

      try {
        const data = await layLichDayCuaToi(hocKyId);

        if (conHieuLuc && requestId === requestIdRef.current) {
          setDanhSachLop(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (conHieuLuc && requestId === requestIdRef.current) {
          setDanhSachLop([]);
          setLoi(err.message || "Không tải được lịch giảng dạy.");
        }
      } finally {
        if (conHieuLuc && requestId === requestIdRef.current) {
          setDangTai(false);
        }
      }
    }

    taiDuLieu();

    return () => {
      conHieuLuc = false;
    };
  }, [hocKyId]);

  // Lọc danh sách lớp theo từ khóa tìm kiếm.
  const danhSachLoc = useMemo(() => {
    const q = tuKhoa.trim().toLocaleLowerCase("vi");

    return danhSachLop.filter((lop) => {
      const thongTin = `
        ${lop.ma_mon || ""}
        ${lop.ten_mon || ""}
        ${lop.ma_lop || ""}
        ${lop.ten_phong || ""}
        ${THU_TEN[lop.thu] || ""}
        ${CA_TEN[lop.ca] || ""}
      `.toLocaleLowerCase("vi");

      return !q || thongTin.includes(q);
    });
  }, [danhSachLop, tuKhoa]);

  // Chuẩn bị dữ liệu cho thời khóa biểu.
  const ketQuaChoGrid = useMemo(() => {
    const ketQua = {};

    danhSachLop.forEach((lop) => {
      ketQua[`lop-${lop.id || lop.ma_lop || lop.ma_mon}`] = lop;
    });

    return ketQua;
  }, [danhSachLop]);

  // Thống kê lịch giảng dạy.
  const soNgayDay = new Set(
    danhSachLop.map((lop) => lop.thu).filter(Boolean)
  ).size;

  const hocKyChon = danhSachHocKy.find(
    (hk) => String(hk.id) === String(hocKyId)
  );

  return (
    <div className="app-shell schedule-page">
      <div className="page-header">
        <div>
          <h1>Lịch giảng dạy của tôi</h1>
  
        </div>

        <div className="schedule-summary">
          <span>
            <strong>{danhSachLop.length}</strong> lớp phụ trách
          </span>

          <span>
            <strong>{soNgayDay}</strong> ngày giảng dạy
          </span>
        </div>
      </div>

      {loi && (
        <div
          className="alert"
          role="alert"
          style={{ marginBottom: 14 }}
        >
          {loi}
        </div>
      )}

      <section className="panel schedule-grid-panel">
        <div className="schedule-panel-heading">
          <div>
            <h2>Thời khóa biểu</h2>
            <p className="hint">
              {hocKyChon?.ten_hien_thi || "Chọn học kỳ để xem lịch"}
            </p>
          </div>

          <div className="crud-toolbar-actions">
            <label className="field-inline-label">
              Học kỳ

              <select
                value={hocKyId}
                onChange={(e) => {
                  setTuKhoa("");
                  setDanhSachLop([]);
                  setHocKyId(e.target.value);
                }}
                aria-label="Chọn học kỳ xem lịch giảng dạy"
                disabled={dangTaiHocKy || !danhSachHocKy.length}
              >
                <option value="">Chọn học kỳ</option>

                {danhSachHocKy.map((hk) => (
                  <option key={hk.id} value={hk.id}>
                    {hk.ten_hien_thi}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {dangTaiHocKy || dangTai ? (
          <div className="tt-empty-state">
            Đang tải lịch giảng dạy…
          </div>
        ) : (
          <div className="schedule-grid-viewport">
            <TimetableGrid
              ketQua={
                Object.keys(ketQuaChoGrid).length
                  ? ketQuaChoGrid
                  : null
              }
              thongDiepRong={
                danhSachHocKy.length
                  ? "Bạn chưa được phân công lớp nào trong học kỳ này."
                  : "Chưa có học kỳ nào được thiết lập trong hệ thống."
              }
            />
          </div>
        )}
      </section>

      <section className="panel schedule-courses-panel">
        <div className="schedule-panel-heading">
          <div>
            <h2>Danh sách lớp phụ trách</h2>
            <p className="hint">
              Tra cứu theo mã môn, tên môn, mã lớp hoặc phòng học.
            </p>
          </div>

          <span className="result-count">
            {danhSachLoc.length} / {danhSachLop.length} lớp
          </span>
        </div>

        <div className="schedule-list-toolbar">
          <div className="search-field schedule-search">
            <span aria-hidden="true">⌕</span>

            <input
              aria-label="Tìm lớp giảng dạy"
              placeholder="Tìm môn học, mã lớp, phòng học…"
              value={tuKhoa}
              onChange={(e) => setTuKhoa(e.target.value)}
            />

            {tuKhoa && (
              <button
                type="button"
                className="clear-search"
                aria-label="Xóa từ khóa"
                onClick={() => setTuKhoa("")}
              >
                ×
              </button>
            )}
          </div>
        </div>

        {dangTaiHocKy || dangTai ? (
          <div className="tt-empty-state">
            Đang tải danh sách lớp…
          </div>
        ) : danhSachLoc.length === 0 ? (
          <div className="empty-filter-state">
            <strong>
              {danhSachLop.length
                ? "Không tìm thấy lớp phù hợp"
                : danhSachHocKy.length
                ? "Chưa có lớp được phân công trong học kỳ này"
                : "Chưa có học kỳ trong hệ thống"}
            </strong>

            <span>
              {danhSachLop.length
                ? "Thử lại bằng từ khóa khác."
                : danhSachHocKy.length
                ? "Chọn học kỳ khác hoặc liên hệ cán bộ đào tạo để kiểm tra phân công giảng dạy."
                : "Liên hệ cán bộ đào tạo để thiết lập học kỳ."}
            </span>
          </div>
        ) : (
          <div className="schedule-list-scroll">
            <table className="schedule-course-table">
              <thead>
                <tr>
                  <th>Môn học</th>
                  <th>Mã lớp</th>
                  <th>Lịch học</th>
                  <th>Phòng học</th>
                  <th>Sĩ số</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {danhSachLoc.map((lop) => {
                  const siSoDaDangKy = Number(
                    lop.si_so_da_dang_ky || 0
                  );

                  const siSoToiDa = Number(
                    lop.si_so_toi_da || 0
                  );

                  const tiLe =
                    siSoToiDa > 0
                      ? Math.max(
                          0,
                          Math.min(
                            100,
                            Math.round(
                              (siSoDaDangKy / siSoToiDa) * 100
                            )
                          )
                        )
                      : 0;

                  return (
                    <tr
                      key={lop.id}
                      className="clickable-row"
                      onClick={() => xemDanhSachSinhVien(lop)}
                      title="Nhấn để chuyển đến trang nhập điểm"
                    >
                      <td>
                        <strong>{lop.ten_mon}</strong>
                        <span className="table-subtext">
                          {lop.ma_mon || "—"}
                        </span>
                      </td>

                      <td className="mono">
                        {lop.ma_lop || "—"}
                      </td>

                      <td>
                        <strong>
                          {THU_TEN[lop.thu] || "—"}
                        </strong>

                        <span className="table-subtext">
                          {CA_TEN[lop.ca] || "—"}
                        </span>
                      </td>

                      <td>
                        {lop.ten_phong || "Chưa xếp phòng"}
                      </td>

                      <td>
                        <strong>
                          {siSoDaDangKy}/
                          {siSoToiDa || "—"}
                        </strong>

                        <span className="seat-track">
                          <span
                            style={{ width: `${tiLe}%` }}
                          />
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            xemDanhSachSinhVien(lop);
                          }}
                        >
                          Nhập điểm
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}