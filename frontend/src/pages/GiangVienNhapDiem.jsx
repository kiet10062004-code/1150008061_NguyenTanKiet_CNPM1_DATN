
import { useEffect, useMemo, useState } from "react";
import {
  capNhatDiemDangKy,
  layDanhSachHocKy,
  layDanhSachSinhVienLopNhapDiem,
  layLopNhapDiem,
} from "../api/academicApi";

const THU_TEN = {
  2: "Thứ 2", 3: "Thứ 3", 4: "Thứ 4",
  5: "Thứ 5", 6: "Thứ 6", 7: "Thứ 7", 8: "Chủ nhật"
};

const CA_TEN = {
  1: "Ca 1 · 07:00–09:15",
  2: "Ca 2 · 09:30–11:45",
  3: "Ca 3 · 13:00–15:15",
  4: "Ca 4 · 15:30–17:45"
};

function nhanKetQua(sv) {
  if (sv.diem_tong_ket == null || sv.diem_tong_ket === "") {
    return <span className="grade-status grade-pending">Chưa nhập điểm</span>;
  }

  return Number(sv.diem_tong_ket) > 4
    ? <span className="grade-status grade-passed">Đạt</span>
    : <span className="grade-status grade-failed">Rớt</span>;
}

export default function GiangVienNhapDiem() {
  const [hocKyList, setHocKyList] = useState([]);
  const [danhSachLop, setDanhSachLop] = useState([]);
  const [hocKyId, setHocKyId] = useState("");
  const [lopDangChon, setLopDangChon] = useState(null);
  const [danhSachSinhVien, setDanhSachSinhVien] = useState([]);
  const [diemNhap, setDiemNhap] = useState({});

  const [tuKhoaLop, setTuKhoaLop] = useState("");
  const [tuKhoaSinhVien, setTuKhoaSinhVien] = useState("");
  const [trangSinhVien, setTrangSinhVien] = useState(1);

  const [dangTai, setDangTai] = useState(true);
  const [dangTaiSinhVien, setDangTaiSinhVien] = useState(false);
  const [dangLuuId, setDangLuuId] = useState(null);
  const [loi, setLoi] = useState(null);
  const [thongBao, setThongBao] = useState(null);

  useEffect(() => {
    let alive = true;

    async function taiDuLieu() {
      setDangTai(true);
      setLoi(null);

      try {
        const [hocKyData, lopData] = await Promise.all([
          layDanhSachHocKy(),
          layLopNhapDiem()
        ]);

        if (!alive) return;

        const hocKys = Array.isArray(hocKyData) ? hocKyData : [];
        const lops = Array.isArray(lopData) ? lopData : [];

        setHocKyList(hocKys);
        setDanhSachLop(lops);

        const hocKyMacDinh =
          lops.find((lop) => lop.cho_phep_nhap_diem)?.hoc_ky_id
          ?? lops[0]?.hoc_ky_id
          ?? hocKys.find((hk) => hk.da_xu_ly_dong)?.id
          ?? hocKys[0]?.id
          ?? "";

        setHocKyId(hocKyMacDinh === "" ? "" : String(hocKyMacDinh));
      } catch (err) {
        if (alive) {
          setLoi(err.message || "Không tải được danh sách lớp giảng dạy.");
        }
      } finally {
        if (alive) setDangTai(false);
      }
    }

    taiDuLieu();
    return () => { alive = false; };
  }, []);

  const danhSachLopLoc = useMemo(() => {
    const q = tuKhoaLop.trim().toLocaleLowerCase("vi");

    return danhSachLop.filter((lop) => {
      const dungHocKy = String(lop.hoc_ky_id) === String(hocKyId);
      const dungTuKhoa = !q ||
        `${lop.ma_lop || ""} ${lop.ma_mon || ""} ${lop.ten_mon || ""}`
          .toLocaleLowerCase("vi")
          .includes(q);

      return dungHocKy && dungTuKhoa;
    });
  }, [danhSachLop, hocKyId, tuKhoaLop]);

  const tongLop = danhSachLop.filter(
    (lop) => String(lop.hoc_ky_id) === String(hocKyId)
  ).length;

  const cacLopTrongKy = danhSachLop.filter(
    (lop) => String(lop.hoc_ky_id) === String(hocKyId)
  );

  const tongSinhVien = cacLopTrongKy.reduce(
    (sum, lop) => sum + Number(lop.so_sinh_vien || 0), 0
  );

  const tongChuaNhap = cacLopTrongKy.reduce(
    (sum, lop) => sum + Number(lop.so_chua_nhap_diem || 0), 0
  );

  const tongDaNhap = Math.max(0, tongSinhVien - tongChuaNhap);

  const tiLeNhapDiem = tongSinhVien > 0
    ? Math.round(tongDaNhap / tongSinhVien * 100)
    : 0;

  const sinhVienDaLoc = useMemo(() => {
    const q = tuKhoaSinhVien.trim().toLocaleLowerCase("vi");

    return danhSachSinhVien.filter((sv) =>
      `${sv.mssv || ""} ${sv.ho_ten || ""}`
        .toLocaleLowerCase("vi")
        .includes(q)
    );
  }, [danhSachSinhVien, tuKhoaSinhVien]);

  const soTrang = Math.max(1, Math.ceil(sinhVienDaLoc.length / 10));

  const sinhVienHienThi = sinhVienDaLoc.slice(
    (trangSinhVien - 1) * 10,
    trangSinhVien * 10
  );

  async function moDanhSachSinhVien(lop) {
    setLoi(null);
    setThongBao(null);
    setLopDangChon(lop);
    setDangTaiSinhVien(true);
    setDanhSachSinhVien([]);
    setDiemNhap({});
    setTuKhoaSinhVien("");
    setTrangSinhVien(1);

    try {
      const data = await layDanhSachSinhVienLopNhapDiem(lop.id);

      setLopDangChon(data.lop || lop);

      const rows = Array.isArray(data.danh_sach)
        ? data.danh_sach
        : [];

      setDanhSachSinhVien(rows);

      setDiemNhap(
        Object.fromEntries(
          rows.map((sv) => [
            sv.id,
            sv.diem_tong_ket == null ? "" : String(sv.diem_tong_ket)
          ])
        )
      );
    } catch (err) {
      setLoi(err.message || "Không tải được danh sách sinh viên của lớp.");
    } finally {
      setDangTaiSinhVien(false);
    }
  }

  async function luuDiem(sv) {
    const raw = diemNhap[sv.id];

    if (raw == null || String(raw).trim() === "") {
      setLoi(`Vui lòng nhập điểm cho sinh viên ${sv.mssv}.`);
      return;
    }

    const diem = Number(raw);

    if (!Number.isFinite(diem) || diem < 0 || diem > 10) {
      setLoi("Điểm tổng kết phải nằm trong khoảng 0 đến 10.");
      return;
    }

    if (Math.abs(diem * 100 - Math.round(diem * 100)) > 1e-7) {
      setLoi("Điểm chỉ được có tối đa 2 chữ số thập phân.");
      return;
    }

    setLoi(null);
    setThongBao(null);
    setDangLuuId(sv.id);

    try {
      const result = await capNhatDiemDangKy(sv.id, diem.toFixed(2));

      setDanhSachSinhVien((prev) =>
        prev.map((row) =>
          row.id === sv.id
            ? {
                ...row,
                diem_tong_ket: result.diem_tong_ket,
                da_dat: result.da_dat
              }
            : row
        )
      );

      setDiemNhap((prev) => ({
        ...prev,
        [sv.id]: String(result.diem_tong_ket)
      }));

      setDanhSachLop((prev) =>
        prev.map((lop) => {
          if (lop.id !== lopDangChon?.id) return lop;

          const soChuaNhap = Math.max(
            0,
            Number(lop.so_chua_nhap_diem || 0) -
              (sv.diem_tong_ket == null ? 1 : 0)
          );

          return { ...lop, so_chua_nhap_diem: soChuaNhap };
        })
      );

      setThongBao(
        `Đã lưu điểm ${result.diem_tong_ket} cho ${sv.ho_ten}. Kết quả: ${result.ket_qua}.`
      );
    } catch (err) {
      setLoi(err.message || "Không lưu được điểm. Vui lòng thử lại.");
    } finally {
      setDangLuuId(null);
    }
  }

  return (
    <div className="app-shell history-page grade-entry-page">
      <div className="page-header grade-page-header">
        <div>
          <h1>Nhập điểm học phần</h1>
        </div>

        <label className="grade-term-select">
          <span>Học kỳ đang xem</span>
          <select
            value={hocKyId}
            onChange={(e) => {
              setHocKyId(e.target.value);
              setLopDangChon(null);
              setDanhSachSinhVien([]);
              setDiemNhap({});
              setTuKhoaLop("");
              setLoi(null);
              setThongBao(null);
            }}
          >
            <option value="">Chọn học kỳ</option>
            {hocKyList.map((hk) => (
              <option key={hk.id} value={hk.id}>
                {hk.ten_hien_thi || `${hk.loai} - ${hk.nam_hoc}`}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loi && <div className="alert" role="alert">{loi}</div>}
      {thongBao && <div className="alert success" role="status">{thongBao}</div>}

      <section className="panel grade-class-panel">
        <div className="grade-section-heading">
          <div>
            <span className="grade-section-kicker">DANH SÁCH PHÂN CÔNG</span>
            <h2>Lớp học phần</h2>
            <p className="hint">Chọn một lớp để xem danh sách và nhập điểm sinh viên.</p>
          </div>
          <span className="result-count">{danhSachLopLoc.length} lớp</span>
        </div>

        <div className="grade-list-toolbar">
          <div className="search-field grade-search">
            <span aria-hidden="true">⌕</span>
            <input
              placeholder="Tìm theo mã lớp, mã môn hoặc tên môn..."
              value={tuKhoaLop}
              onChange={(e) => setTuKhoaLop(e.target.value)}
              aria-label="Tìm lớp học phần"
            />
            {tuKhoaLop && (
              <button
                type="button"
                className="clear-search"
                onClick={() => setTuKhoaLop("")}
                aria-label="Xóa từ khóa"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {dangTai ? (
          <div className="tt-empty-state">Đang tải danh sách lớp…</div>
        ) : danhSachLopLoc.length === 0 ? (
          <div className="grade-empty">
            <strong>Không có lớp học phần phù hợp</strong>
            <p>Thử chọn học kỳ khác hoặc thay đổi từ khóa tìm kiếm.</p>
          </div>
        ) : (
          <div className="grade-class-list">
            {danhSachLopLoc.map((lop) => {
              const siSo = Number(lop.so_sinh_vien || 0);
              const chuaNhap = Number(lop.so_chua_nhap_diem || 0);
              const daNhap = Math.max(0, siSo - chuaNhap);
              const tiLe = siSo > 0 ? Math.round(daNhap / siSo * 100) : 0;
              const dangChon = lopDangChon?.id === lop.id;

              return (
                <div
                  key={lop.id}
                  className={`grade-class-row ${dangChon ? "selected" : ""}`}
                >
                  <div className="grade-class-code">{lop.ma_lop}</div>

                  <div className="grade-class-info">
                    <strong>{lop.ten_mon}</strong>
                    <span>{lop.ma_mon} · {lop.so_tin_chi} tín chỉ</span>
                  </div>

                  <div className="grade-class-size">
                    <strong>{siSo}</strong>
                    <span>Sinh viên</span>
                  </div>

                  <div className="grade-progress">
                    <small>
                      {lop.cho_phep_nhap_diem
                        ? `${daNhap}/${siSo} đã nhập`
                        : "Chờ chốt đăng ký"}
                    </small>
                  </div>

                  <div className="grade-class-action">
                    {!lop.cho_phep_nhap_diem ? (
                      <span className="grade-status grade-pending">
                        Chờ chốt đăng ký
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={dangChon ? "btn-primary grade-view-btn active" : "btn-secondary grade-view-btn"}
                        onClick={() => moDanhSachSinhVien(lop)}
                      >
                        {dangChon ? "Đang xem lớp" : "Xem danh sách"}
                        <span aria-hidden="true"></span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {lopDangChon && (
        <section className="panel grade-detail-panel">
          <div className="grade-detail-heading">
            <div>
              <span className="grade-section-kicker">CHI TIẾT LỚP HỌC PHẦN</span>
              <h2>{lopDangChon.ten_mon}</h2>
              <div className="grade-detail-meta">
                <span className="grade-detail-code">{lopDangChon.ma_lop}</span>
                <span>{lopDangChon.hoc_ky_hien_thi}</span>
                <span>{THU_TEN[lopDangChon.thu] || "Chưa xếp thứ"}</span>
                <span>{CA_TEN[lopDangChon.ca] || "Chưa xếp ca"}</span>
              </div>
            </div>
            <div className="grade-detail-count">
              <strong>{danhSachSinhVien.length}</strong>
              <span>Sinh viên</span>
            </div>
          </div>

          {!lopDangChon.cho_phep_nhap_diem && (
            <div className="inline-note warning-note">
              Lớp chưa được phép nhập điểm vì học kỳ chưa chốt đăng ký.
            </div>
          )}

          <div className="grade-student-toolbar">
            <div>
              <h3>Danh sách sinh viên</h3>
              <p>Nhập điểm tổng kết theo thang điểm 10.</p>
            </div>

            <div className="search-field grade-student-search">
              <span aria-hidden="true">⌕</span>
              <input
                placeholder="Tìm MSSV hoặc họ tên..."
                value={tuKhoaSinhVien}
                onChange={(e) => {
                  setTuKhoaSinhVien(e.target.value);
                  setTrangSinhVien(1);
                }}
                aria-label="Tìm sinh viên"
              />
              {tuKhoaSinhVien && (
                <button
                  type="button"
                  className="clear-search"
                  onClick={() => {
                    setTuKhoaSinhVien("");
                    setTrangSinhVien(1);
                  }}
                  aria-label="Xóa từ khóa"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {dangTaiSinhVien ? (
            <div className="tt-empty-state">Đang tải danh sách sinh viên…</div>
          ) : (
            <>
              <div className="table-scroll-region grade-student-table-wrap">
                <table className="data-table grade-student-table">
                  <thead>
                    <tr>
                      <th>STT</th>
                      <th>MSSV</th>
                      <th>Họ và tên</th>
                      <th>Điểm tổng kết</th>
                      <th>Kết quả</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sinhVienHienThi.map((sv, index) => {
                      const busy = dangLuuId === sv.id;
                      const raw = diemNhap[sv.id] ?? "";

                      const valid = raw !== "" &&
                        Number.isFinite(Number(raw)) &&
                        Number(raw) >= 0 &&
                        Number(raw) <= 10 &&
                        Math.abs(Number(raw) * 100 - Math.round(Number(raw) * 100)) <= 1e-7;

                      return (
                        <tr key={sv.id}>
                          <td className="grade-stt">
                            {(trangSinhVien - 1) * 10 + index + 1}
                          </td>
                          <td className="mono">{sv.mssv}</td>
                          <td><strong>{sv.ho_ten}</strong></td>
                          <td>
                            <input
                              className="grade-score-input"
                              type="number"
                              min="0"
                              max="10"
                              step="0.01"
                              value={raw}
                              disabled={!lopDangChon.cho_phep_nhap_diem || busy}
                              onChange={(e) =>
                                setDiemNhap((prev) => ({
                                  ...prev,
                                  [sv.id]: e.target.value
                                }))
                              }
                              aria-label={`Điểm tổng kết của ${sv.ho_ten}`}
                            />
                          </td>
                          <td>{nhanKetQua(sv)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn-primary grade-save-btn"
                              disabled={!lopDangChon.cho_phep_nhap_diem || busy || !valid}
                              onClick={() => luuDiem(sv)}
                            >
                              {busy ? "Đang lưu…" : "Lưu điểm"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                    {!sinhVienHienThi.length && (
                      <tr>
                        <td colSpan={6} className="table-empty-cell">
                          {danhSachSinhVien.length
                            ? "Không tìm thấy sinh viên phù hợp."
                            : "Lớp chưa có sinh viên đăng ký."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {sinhVienDaLoc.length > 0 && (
                <div className="grade-pagination">
                  <span>
                    Hiển thị {Math.min((trangSinhVien - 1) * 10 + 1, sinhVienDaLoc.length)}
                    –{Math.min(trangSinhVien * 10, sinhVienDaLoc.length)}
                    {" "}trong {sinhVienDaLoc.length} sinh viên
                  </span>

                  <div>
                    <button
                      type="button"
                      disabled={trangSinhVien <= 1}
                      onClick={() => setTrangSinhVien((p) => p - 1)}
                    >
                       Trước
                    </button>
                    <strong>{trangSinhVien} / {soTrang}</strong>
                    <button
                      type="button"
                      disabled={trangSinhVien >= soTrang}
                      onClick={() => setTrangSinhVien((p) => p + 1)}
                    >
                      Sau 
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
