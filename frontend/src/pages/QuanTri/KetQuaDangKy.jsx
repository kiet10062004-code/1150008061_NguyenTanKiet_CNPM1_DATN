
import { useEffect, useRef, useState } from "react";
import {
  layKetQuaDangKy,
  quanTriApi,
} from "../../api/academicApi";
import ChonHocKy from "../../components/ChonHocKy";

const CA_TEN = {
  1: "Ca 1",
  2: "Ca 2",
  3: "Ca 3",
  4: "Ca 4",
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

const KICH_THUOC_TRANG = [10, 25, 50, 100];

function csvCell(value) {
  let text = String(value ?? "");

  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function thamSoLoc(tuKhoa) {
  return {
    paginate: "1",
    search: tuKhoa.trim(),
  };
}

function dinhDangNgayGioCSV(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type) =>
    parts.find((p) => p.type === type)?.value || "";

  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

function dongCSV(dk) {
  const lop = dk.lop_hoc_phan_detail || {};

  return [
    lop.ma_mon,
    lop.ten_mon,
    dk.mssv,
    dk.ten_sinh_vien,
    lop.ma_lop,
    `${THU_TEN[lop.thu] || ""} - ${CA_TEN[lop.ca] || ""}`,
    dinhDangNgayGioCSV(dk.ngay_dang_ky),
  ];
}

export default function QuanTriKetQuaDangKy() {
  const [hocKyId, setHocKyId] = useState(null);
  const [tenHocKy, setTenHocKy] = useState("");
  const [danhSach, setDanhSach] = useState([]);
  const [tongBanGhi, setTongBanGhi] = useState(0);

  const [dangTai, setDangTai] = useState(false);
  const [dangXuat, setDangXuat] = useState(false);
  const [loi, setLoi] = useState(null);

  const [tuKhoa, setTuKhoa] = useState("");
  const [trang, setTrang] = useState(1);
  const [kichThuoc, setKichThuoc] = useState(25);
  const [refreshKey, setRefreshKey] = useState(0);

  const requestSequence = useRef(0);

  useEffect(() => {
    if (!hocKyId) {
      setDanhSach([]);
      setTongBanGhi(0);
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
          ...thamSoLoc(tuKhoa),
          page: String(trang),
          page_size: String(kichThuoc),
        };

        const pageData = await layKetQuaDangKy(
          hocKyId,
          params
        );

        if (!alive || sequence !== requestSequence.current) return;

        const rows = Array.isArray(pageData?.results)
          ? pageData.results
          : [];

        const count = Number(pageData?.count || 0);

        const pageCount = Math.max(
          1,
          Math.ceil(count / kichThuoc)
        );

        if (trang > pageCount) {
          setTrang(pageCount);
          return;
        }

        setDanhSach(rows);
        setTongBanGhi(count);
      } catch (err) {
        if (alive && sequence === requestSequence.current) {
          setLoi(err.message || "Không tải được dữ liệu đăng ký.");
          setDanhSach([]);
          setTongBanGhi(0);
        }
      } finally {
        if (alive && sequence === requestSequence.current) {
          setDangTai(false);
        }
      }
    }, tuKhoa.trim() ? 250 : 80);

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [hocKyId, trang, kichThuoc, tuKhoa, refreshKey]);

  function taoTenFileCSV(tenHocKy) {
    const tenAnToan = String(tenHocKy || "hoc-ky")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase();

    return `danh-sach-dang-ky-${tenAnToan || "hoc-ky"}.csv`;
  }

  function xuLyChonHocKy(id, ten) {
    setHocKyId(id);
    setTenHocKy(ten || `Hoc ky ${id}`);
    setTrang(1);
    setTuKhoa("");
  }

  async function xuLyHuy(dk) {
    const maLop = dk.lop_hoc_phan_detail?.ma_lop || "";

    if (
      !window.confirm(
        `Hủy đăng ký của ${dk.mssv} – lớp ${maLop}?`
      )
    ) {
      return;
    }

    setLoi(null);

    try {
      await quanTriApi.xoa("ketQuaDangKy", dk.id);

      if (danhSach.length === 1 && trang > 1) {
        setTrang((p) => p - 1);
      } else {
        setRefreshKey((key) => key + 1);
      }
    } catch (err) {
      setLoi(err.message || "Không thể hủy đăng ký.");
    }
  }

  async function xuatCSV() {
    if (!hocKyId || !tongBanGhi || dangXuat) return;

    setDangXuat(true);
    setLoi(null);

    try {
      const baseParams = {
        ...thamSoLoc(tuKhoa),
        page_size: "100",
        page: "1",
      };

      const first = await layKetQuaDangKy(
        hocKyId,
        baseParams
      );

      const allRows = [...(first.results || [])];

      const count = Number(first.count || 0);
      const pages = Math.ceil(count / 100);

      for (let page = 2; page <= pages; page += 1) {
        const data = await layKetQuaDangKy(hocKyId, {
          ...baseParams,
          page: String(page),
        });

        allRows.push(...(data.results || []));
      }

      const allRowsSapXep = [...allRows].sort((a, b) => {
        const lopA = a.lop_hoc_phan_detail || {};
        const lopB = b.lop_hoc_phan_detail || {};

        const mon = String(lopA.ma_mon || "").localeCompare(
          String(lopB.ma_mon || ""),
          "vi",
          { numeric: true }
        );

        if (mon !== 0) return mon;

        const lop = String(lopA.ma_lop || "").localeCompare(
          String(lopB.ma_lop || ""),
          "vi",
          { numeric: true }
        );

        if (lop !== 0) return lop;

        const timeA = Date.parse(a.ngay_dang_ky) || 0;
        const timeB = Date.parse(b.ngay_dang_ky) || 0;

        return timeA - timeB;
      });

      const headers = [
        "Mã môn",
        "Môn học",
        "MSSV",
        "Sinh viên",
        "Lớp học phần",
        "Lịch học",
        "Ngày đăng ký",
      ];

      const dongTong = [
        "TỔNG LƯỢT ĐĂNG KÝ",
        allRowsSapXep.length,
        "",
        "",
        "",
        "",
        "",
      ];

      const csv = 
        "\uFEFF" +
        [
          dongTong,
          [],
          headers,
          ...allRowsSapXep.map(dongCSV),
        ]
          .map((row) => row.map(csvCell).join(";"))
          .join("\r\n");

      const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;",
      });

      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = taoTenFileCSV(tenHocKy);

      document.body.appendChild(a);
      a.click();
      a.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setLoi(err.message || "Không thể xuất CSV.");
    } finally {
      setDangXuat(false);
    }
  }

  const tongTrang = Math.max(
    1,
    Math.ceil(tongBanGhi / kichThuoc)
  );

  const trangHieuLuc = Math.min(trang, tongTrang);

  const tu = tongBanGhi
    ? (trangHieuLuc - 1) * kichThuoc + 1
    : 0;

  const den = Math.min(
    trangHieuLuc * kichThuoc,
    tongBanGhi
  );

  return (
    <div className="registration-results-page">
      <div className="admin-toolbar crud-toolbar">
        <div>
          <h1>Kết quả đăng ký</h1>
        </div>
      </div>

      <ChonHocKy onXem={xuLyChonHocKy} />

      {loi && (
        <div
          className="alert"
          role="alert"
          style={{ marginBottom: 14 }}
        >
          {loi}
        </div>
      )}

      {hocKyId && (
        <>
          <div className="history-stats result-stats">
            <div className="history-stat">
              <span>Tổng lượt đăng ký</span>
              <strong>
                {Number(tongBanGhi).toLocaleString("vi-VN")}
              </strong>
            </div>
          </div>

          <section className="panel results-table-panel">
            <div className="crud-table-toolbar">
              <div className="search-field crud-search-field">
                <span aria-hidden="true">⌕</span>

                <input
                  aria-label="Tìm đăng ký"
                  placeholder="Tìm MSSV, sinh viên, môn học hoặc mã lớp…"
                  value={tuKhoa}
                  onChange={(e) => {
                    setTuKhoa(e.target.value);
                    setTrang(1);
                  }}
                />

                {tuKhoa && (
                  <button
                    type="button"
                    className="clear-search"
                    aria-label="Xóa từ khóa"
                    onClick={() => {
                      setTuKhoa("");
                      setTrang(1);
                    }}
                  >
                    ×
                  </button>
                )}
              </div>

              <div className="results-tools">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={xuatCSV}
                  disabled={!tongBanGhi || dangXuat}
                >
                  {dangXuat
                    ? "Đang xuất…"
                    : "Xuất danh sách CSV"}
                </button>
              </div>
            </div>

            {dangTai ? (
              <div className="tt-empty-state">
                Đang tải dữ liệu…
              </div>
            ) : (
              <div className="table-scroll-region result-table-scroll">
                <table className="data-table result-table">
                  <thead>
                    <tr>
                      <th>MSSV</th>
                      <th>Sinh viên</th>
                      <th>Lớp học phần</th>
                      <th>Môn học</th>
                      <th>Lịch học</th>
                      <th>Ngày đăng ký</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>

                  <tbody>
                    {danhSach.map((dk) => {
                      const lop = dk.lop_hoc_phan_detail || {};

                      return (
                        <tr key={dk.id}>
                          <td className="mono">
                            {dk.mssv}
                          </td>

                          <td>
                            <strong>{dk.ten_sinh_vien}</strong>
                          </td>

                          <td className="mono">
                            {lop.ma_lop || "—"}
                          </td>

                          <td>
                            <strong>{lop.ten_mon || "—"}</strong>
                            <span className="table-subtext">
                              {lop.ma_mon || ""}
                            </span>
                          </td>

                          <td>
                            {THU_TEN[lop.thu] || "—"}
                            <span className="table-subtext">
                              {CA_TEN[lop.ca] || "—"}
                            </span>
                          </td>

                          <td>
                            {dk.ngay_dang_ky
                              ? new Date(
                                  dk.ngay_dang_ky
                                ).toLocaleString("vi-VN")
                              : "—"}
                          </td>

                          <td>
                            <div className="row-actions result-actions">
                              <button
                                type="button"
                                className="icon-btn danger"
                                onClick={() => xuLyHuy(dk)}
                              >
                                Hủy đăng ký
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {!danhSach.length && (
                      <tr>
                        <td
                          colSpan={7}
                          className="table-empty-cell"
                        >
                          {tongBanGhi
                            ? "Không có dữ liệu phù hợp với từ khóa."
                            : "Chưa có sinh viên đăng ký trong học kỳ này."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {!dangTai && (
              <div className="table-pagination">
                <span>
                  Hiển thị <strong>{tu}–{den}</strong> trong{" "}
                  <strong>{tongBanGhi}</strong> lượt đăng ký
                </span>

                <div className="pagination-controls">
                  <label>
                    Hàng/trang
                    <select
                      value={kichThuoc}
                      onChange={(e) => {
                        setKichThuoc(Number(e.target.value));
                        setTrang(1);
                      }}
                    >
                      {KICH_THUOC_TRANG.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    className="pagination-button"
                    disabled={trangHieuLuc <= 1}
                    onClick={() => setTrang(1)}
                  >
                    «
                  </button>

                  <button
                    type="button"
                    className="pagination-button"
                    disabled={trangHieuLuc <= 1}
                    onClick={() =>
                      setTrang((p) => Math.max(1, p - 1))
                    }
                  >
                    Trước
                  </button>

                  <span className="pagination-page">
                    {trangHieuLuc} / {tongTrang}
                  </span>

                  <button
                    type="button"
                    className="pagination-button"
                    disabled={trangHieuLuc >= tongTrang}
                    onClick={() =>
                      setTrang((p) => Math.min(tongTrang, p + 1))
                    }
                  >
                    Sau
                  </button>

                  <button
                    type="button"
                    className="pagination-button"
                    disabled={trangHieuLuc >= tongTrang}
                    onClick={() => setTrang(tongTrang)}
                  >
                    »
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
