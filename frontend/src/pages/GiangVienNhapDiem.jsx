
import { useEffect, useMemo, useRef, useState } from "react";
import {capNhatDiemDangKy,capNhatDiemHangLoat,layDanhSachHocKy,layDanhSachSinhVienLopNhapDiem,layLopNhapDiem,} from "../api/academicApi";
import { useSearchParams } from "react-router-dom";

const THU_TEN = {
  2: "Thứ 2",
  3: "Thứ 3",
  4: "Thứ 4",
  5: "Thứ 5",
  6: "Thứ 6",
  7: "Thứ 7",
  8: "Chủ nhật",
};

const CA_TEN = {
  1: "Ca 1 · 07:00–09:15",
  2: "Ca 2 · 09:30–11:45",
  3: "Ca 3 · 13:00–15:15",
  4: "Ca 4 · 15:30–17:45",
};

function nhanKetQua(sv) {
  if (sv.diem_tong_ket == null || sv.diem_tong_ket === "") {
    return <span className="grade-status grade-pending">Chưa nhập điểm</span>;
  }

  return Number(sv.diem_tong_ket) > 4
    ? <span className="grade-status grade-passed">Đạt</span>
    : <span className="grade-status grade-failed">Rớt</span>;
}

function diemHopLe(raw) {
  if (raw == null || String(raw).trim() === "") return false;

  const diem = Number(raw);

  return (
    Number.isFinite(diem) &&
    diem >= 0 &&
    diem <= 10 &&
    Math.abs(diem * 100 - Math.round(diem * 100)) <= 1e-7
  );
}

export default function GiangVienNhapDiem() {
  const khuVucNhapDiemRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const lopIdTuUrl = searchParams.get("lop");

  const [hocKyList, setHocKyList] = useState([]);
  const [danhSachLop, setDanhSachLop] = useState([]);
  const [hocKyId, setHocKyId] = useState("");
  const [lopDangChon, setLopDangChon] = useState(null);
  const [danhSachSinhVien, setDanhSachSinhVien] = useState([]);
  const [diemNhap, setDiemNhap] = useState({});

  const [dangLuuTatCa, setDangLuuTatCa] = useState(false);
  const [tuKhoaLop, setTuKhoaLop] = useState("");
  const [tuKhoaSinhVien, setTuKhoaSinhVien] = useState("");
  const [trangSinhVien, setTrangSinhVien] = useState(1);

  const [dangTai, setDangTai] = useState(true);
  const [dangTaiSinhVien, setDangTaiSinhVien] = useState(false);
  const [dangLuuId, setDangLuuId] = useState(null);
  const [loi, setLoi] = useState(null);
  const [thongBao, setThongBao] = useState(null);
useEffect(() => {
  if (!lopDangChon || dangTaiSinhVien) return;

  const timer = setTimeout(() => {
    khuVucNhapDiemRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, 100);

  return () => clearTimeout(timer);
}, [lopDangChon, dangTaiSinhVien]);
  async function moDanhSachSinhVien(lop, capNhatUrl = false) {
    if (!lop) return;

    setLoi(null);
    setThongBao(null);
    setLopDangChon(lop);
    setDangTaiSinhVien(true);
    setDanhSachSinhVien([]);
    setDiemNhap({});
    setTuKhoaSinhVien("");
    setTrangSinhVien(1);

    if (capNhatUrl) {
      setSearchParams(
        { lop: String(lop.id) },
        { replace: true }
      );
    }

    try {
      const data = await layDanhSachSinhVienLopNhapDiem(lop.id);

      const rows = Array.isArray(data.danh_sach)
        ? data.danh_sach
        : [];

      setLopDangChon(data.lop || lop);
      setDanhSachSinhVien(rows);

      setDiemNhap(
        Object.fromEntries(
          rows.map((sv) => [
            sv.id,
            sv.diem_tong_ket == null
              ? ""
              : String(sv.diem_tong_ket),
          ])
        )
      );
    } catch (err) {
      setLoi(
        err.message ||
        "Không tải được danh sách sinh viên của lớp."
      );
    } finally {
      setDangTaiSinhVien(false);
    }
  }

  useEffect(() => {
    let alive = true;

    async function taiDuLieu() {
      setDangTai(true);
      setLoi(null);

      try {
        const [hocKyData, lopData] = await Promise.all([
          layDanhSachHocKy(),
          layLopNhapDiem(),
        ]);

        if (!alive) return;

        const hocKys = Array.isArray(hocKyData)
          ? hocKyData
          : [];

        const lops = Array.isArray(lopData)
          ? lopData
          : [];

        setHocKyList(hocKys);
        setDanhSachLop(lops);

        const lopDuocChon = lopIdTuUrl
          ? lops.find(
              (lop) => String(lop.id) === String(lopIdTuUrl)
            )
          : null;

        const hocKyMacDinh =
          lopDuocChon?.hoc_ky_id ??
          lops.find((lop) => lop.cho_phep_nhap_diem)?.hoc_ky_id ??
          lops[0]?.hoc_ky_id ??
          hocKys.find((hk) => hk.da_xu_ly_dong)?.id ??
          hocKys[0]?.id ??
          "";

        setHocKyId(
          hocKyMacDinh === ""
            ? ""
            : String(hocKyMacDinh)
        );

        if (lopIdTuUrl && !lopDuocChon) {
          setLoi(
            "Không tìm thấy lớp hoặc bạn không được phân công giảng dạy lớp này."
          );
        }

        if (lopDuocChon) {
          await moDanhSachSinhVien(lopDuocChon);
        }
      } catch (err) {
        if (alive) {
          setLoi(
            err.message ||
            "Không tải được danh sách lớp giảng dạy."
          );
        }
      } finally {
        if (alive) setDangTai(false);
      }
    }

    taiDuLieu();

    return () => {
      alive = false;
    };
  }, [lopIdTuUrl]);

  const danhSachLopLoc = useMemo(() => {
    const q = tuKhoaLop.trim().toLocaleLowerCase("vi");

    return danhSachLop.filter((lop) => {
      const dungHocKy =
        String(lop.hoc_ky_id) === String(hocKyId);

      const dungTuKhoa =
        !q ||
        `${lop.ma_lop || ""} ${lop.ma_mon || ""} ${lop.ten_mon || ""}`
          .toLocaleLowerCase("vi")
          .includes(q);

      return dungHocKy && dungTuKhoa;
    });
  }, [danhSachLop, hocKyId, tuKhoaLop]);

  const sinhVienDaLoc = useMemo(() => {
    const q = tuKhoaSinhVien.trim().toLocaleLowerCase("vi");

    return danhSachSinhVien.filter((sv) =>
      `${sv.mssv || ""} ${sv.ho_ten || ""}`
        .toLocaleLowerCase("vi")
        .includes(q)
    );
  }, [danhSachSinhVien, tuKhoaSinhVien]);

  const soTrang = Math.max(
    1,
    Math.ceil(sinhVienDaLoc.length / 10)
  );

  const sinhVienHienThi = sinhVienDaLoc.slice(
    (trangSinhVien - 1) * 10,
    trangSinhVien * 10
  );

  async function luuDiem(sv) {
    if (
      !lopDangChon?.cho_phep_nhap_diem ||
      dangLuuTatCa ||
      dangLuuId !== null
    ) {
      return;
    }

    const raw = diemNhap[sv.id];

    if (!diemHopLe(raw)) {
      setLoi(
        `Điểm của sinh viên ${sv.mssv} phải từ 0 đến 10, tối đa 2 chữ số thập phân.`
      );
      return;
    }

    const diem = Number(raw);

    setLoi(null);
    setThongBao(null);
    setDangLuuId(sv.id);

    try {
      const result = await capNhatDiemDangKy(
        sv.id,
        diem.toFixed(2)
      );

      setDanhSachSinhVien((prev) =>
        prev.map((row) =>
          row.id === sv.id
            ? {
                ...row,
                diem_tong_ket: result.diem_tong_ket,
                da_dat: result.da_dat,
              }
            : row
        )
      );

      setDiemNhap((prev) => ({
        ...prev,
        [sv.id]: String(result.diem_tong_ket),
      }));

      if (sv.diem_tong_ket == null) {
        setDanhSachLop((prev) =>
          prev.map((lop) =>
            lop.id === lopDangChon?.id
              ? {
                  ...lop,
                  so_chua_nhap_diem: Math.max(
                    0,
                    Number(lop.so_chua_nhap_diem || 0) - 1
                  ),
                }
              : lop
          )
        );
      }

      setThongBao(
        `Đã lưu điểm ${result.diem_tong_ket} cho ${sv.ho_ten}.`
      );
    } catch (err) {
      setLoi(
        err.message ||
        "Không lưu được điểm. Vui lòng thử lại."
      );
    } finally {
      setDangLuuId(null);
    }
  }

  async function luuTatCaDiem() {
    if (
      !lopDangChon ||
      !lopDangChon.cho_phep_nhap_diem ||
      dangLuuTatCa ||
      dangLuuId !== null
    ) {
      return;
    }

    setLoi(null);
    setThongBao(null);

    const thayDoi = [];

    for (const sv of danhSachSinhVien) {
      const raw = String(diemNhap[sv.id] ?? "").trim();

      if (!raw) continue;

      if (!diemHopLe(raw)) {
        setLoi(
          `Điểm của sinh viên ${sv.mssv} phải từ 0 đến 10, tối đa 2 chữ số thập phân.`
        );
        return;
      }

      const diemMoi = Number(raw).toFixed(2);

      const diemCu =
        sv.diem_tong_ket == null
          ? ""
          : Number(sv.diem_tong_ket).toFixed(2);

      if (diemMoi !== diemCu) {
        thayDoi.push({
          dang_ky_id: sv.id,
          diem_tong_ket: diemMoi,
        });
      }
    }

    if (thayDoi.length === 0) {
      setThongBao("Không có điểm nào cần cập nhật.");
      return;
    }

    setDangLuuTatCa(true);

    try {
      const result = await capNhatDiemHangLoat(
        lopDangChon.id,
        thayDoi
      );

      const ketQua = Array.isArray(result.ket_qua)
        ? result.ket_qua
        : [];

      const ketQuaMap = new Map(
        ketQua.map((item) => [
          item.dang_ky_id ?? item.id,
          item,
        ])
      );

      setDanhSachSinhVien((prev) =>
        prev.map((sv) => {
          const updated = ketQuaMap.get(sv.id);

          return updated
            ? {
                ...sv,
                diem_tong_ket: updated.diem_tong_ket,
                da_dat: updated.da_dat,
              }
            : sv;
        })
      );

      setDiemNhap((prev) => {
        const next = { ...prev };

        ketQua.forEach((item) => {
          const id = item.dang_ky_id ?? item.id;
          next[id] = String(item.diem_tong_ket);
        });

        return next;
      });

      const soDiemMoi = ketQua.filter((item) => {
        const id = item.dang_ky_id ?? item.id;

        const sv = danhSachSinhVien.find(
          (row) => row.id === id
        );

        return sv?.diem_tong_ket == null;
      }).length;

      setDanhSachLop((prev) =>
        prev.map((lop) =>
          lop.id === lopDangChon.id
            ? {
                ...lop,
                so_chua_nhap_diem: Math.max(
                  0,
                  Number(lop.so_chua_nhap_diem || 0) - soDiemMoi
                ),
              }
            : lop
        )
      );

      setThongBao(
        `Đã lưu thành công ${
          result.so_luong_da_luu ?? ketQua.length
        } điểm.`
      );
    } catch (err) {
      setLoi(
        err.message ||
        "Không thể lưu điểm hàng loạt."
      );
    } finally {
      setDangLuuTatCa(false);
    }
  }

  function doiHocKy(value) {
    setHocKyId(value);
    setLopDangChon(null);
    setDanhSachSinhVien([]);
    setDiemNhap({});
    setTuKhoaLop("");
    setTuKhoaSinhVien("");
    setTrangSinhVien(1);
    setLoi(null);
    setThongBao(null);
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
            onChange={(e) => doiHocKy(e.target.value)}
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

      {loi && (
        <div className="alert" role="alert">
          {loi}
        </div>
      )}

      {thongBao && (
        <div className="alert success" role="status">
          {thongBao}
        </div>
      )}

      <section className="panel grade-class-panel">
        <div className="grade-section-heading">
          <div>
            <span className="grade-section-kicker">
              DANH SÁCH PHÂN CÔNG
            </span>
            <h2>Lớp học phần</h2>
            <p className="hint">
              Chọn một lớp để xem danh sách và nhập điểm sinh viên.
            </p>
          </div>

          <span className="result-count">
            {danhSachLopLoc.length} lớp
          </span>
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
          <div className="tt-empty-state">
            Đang tải danh sách lớp…
          </div>
        ) : danhSachLopLoc.length === 0 ? (
          <div className="grade-empty">
            <strong>Không có lớp học phần phù hợp</strong>
            <p>
              Thử chọn học kỳ khác hoặc thay đổi từ khóa tìm kiếm.
            </p>
          </div>
        ) : (
          <div className="grade-class-list">
            {danhSachLopLoc.map((lop) => {
              const siSo = Number(lop.so_sinh_vien || 0);
              const chuaNhap = Number(lop.so_chua_nhap_diem || 0);
              const daNhap = Math.max(0, siSo - chuaNhap);
              const dangChon = lopDangChon?.id === lop.id;

              return (
                <div
                  key={lop.id}
                  className={`grade-class-row ${
                    dangChon ? "selected" : ""
                  }`}
                >
                  <div className="grade-class-code">
                    {lop.ma_lop}
                  </div>

                  <div className="grade-class-info">
                    <strong>{lop.ten_mon}</strong>
                    <span>
                      {lop.ma_mon} · {lop.so_tin_chi} tín chỉ
                    </span>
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
                        className={
                          dangChon
                            ? "btn-primary grade-view-btn active"
                            : "btn-secondary grade-view-btn"
                        }
                        disabled={dangLuuTatCa || dangTaiSinhVien}
                        onClick={() => moDanhSachSinhVien(lop, true)}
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
      <section ref={khuVucNhapDiemRef}className="panel grade-detail-panel"id="khu-vuc-nhap-diem">  
        <div className="grade-detail-heading">
            <div>
              <span className="grade-section-kicker">
                CHI TIẾT LỚP HỌC PHẦN
              </span>

              <h2>{lopDangChon.ten_mon}</h2>

              <div className="grade-detail-meta">
                <span className="grade-detail-code">
                  {lopDangChon.ma_lop}
                </span>

                <span>{lopDangChon.hoc_ky_hien_thi}</span>

                <span>
                  {THU_TEN[lopDangChon.thu] || "Chưa xếp thứ"}
                </span>

                <span>
                  {CA_TEN[lopDangChon.ca] || "Chưa xếp ca"}
                </span>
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
            <div className="grade-student-heading">
              <h3>Danh sách sinh viên</h3>
              <p>Nhập điểm tổng kết theo thang điểm 10.</p>
            </div>

            <div className="grade-student-actions">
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

              <button
                type="button"
                className="grade-bulk-save-btn"
                onClick={luuTatCaDiem}
                disabled={
                  dangLuuTatCa ||
                  dangLuuId !== null ||
                  dangTaiSinhVien ||
                  !lopDangChon.cho_phep_nhap_diem ||
                  danhSachSinhVien.length === 0
                }
              >
                <span>
                  {dangLuuTatCa ? "Đang lưu điểm..." : "Lưu tất cả điểm"}
                </span>
              </button>
            </div>
          </div>

          {dangTaiSinhVien ? (
            <div className="tt-empty-state">
              Đang tải danh sách sinh viên…
            </div>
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
                      const valid = diemHopLe(raw);

                      return (
                        <tr key={sv.id}>
                          <td className="grade-stt">
                            {(trangSinhVien - 1) * 10 + index + 1}
                          </td>

                          <td className="mono">{sv.mssv}</td>

                          <td>
                            <strong>{sv.ho_ten}</strong>
                          </td>

                          <td>
                            <input
                              className="grade-score-input"
                              type="number"
                              min="0"
                              max="10"
                              step="0.01"
                              value={raw}
                              disabled={
                                !lopDangChon.cho_phep_nhap_diem ||
                                busy ||
                                dangLuuTatCa
                              }
                              onChange={(e) =>
                                setDiemNhap((prev) => ({
                                  ...prev,
                                  [sv.id]: e.target.value,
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
                              disabled={
                                !lopDangChon.cho_phep_nhap_diem ||
                                busy ||
                                dangLuuTatCa ||
                                !valid
                              }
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
                    Hiển thị{" "}
                    {Math.min(
                      (trangSinhVien - 1) * 10 + 1,
                      sinhVienDaLoc.length
                    )}
                    –{Math.min(
                      trangSinhVien * 10,
                      sinhVienDaLoc.length
                    )}{" "}
                    trong {sinhVienDaLoc.length} sinh viên
                  </span>

                  <div>
                    <button
                      type="button"
                      disabled={trangSinhVien <= 1}
                      onClick={() =>
                        setTrangSinhVien((p) => p - 1)
                      }
                    >
                      Trước
                    </button>

                    <strong>
                      {trangSinhVien} / {soTrang}
                    </strong>

                    <button
                      type="button"
                      disabled={trangSinhVien >= soTrang}
                      onClick={() =>
                        setTrangSinhVien((p) => p + 1)
                      }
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
