
import { useEffect, useMemo, useRef, useState } from "react";
import QuanTriTable from "../../components/QuanTriTable";
import {
  quanTriApi,
  saoChepLopHocPhan,
  taoLopHocPhanHangLoat,
} from "../../api/academicApi";

const THU_LABEL = {
  2: "Thứ 2",
  3: "Thứ 3",
  4: "Thứ 4",
  5: "Thứ 5",
  6: "Thứ 6",
  7: "Thứ 7",
  8: "Chủ nhật",
};

function laHocKyConDungDuoc(hk) {
  if (!hk || hk.da_xu_ly_dong) return false;

  if (
    hk.gio_dong_dang_ky &&
    new Date(hk.gio_dong_dang_ky).getTime() <= Date.now()
  ) {
    return false;
  }

  return true;
}

function taoDongLop() {
  return {
    mon_hoc: "",
    giang_vien: "",
    phong_hoc: "",
    thu: "2",
    ca: "1",
    si_so_toi_da: "60",
    si_so_toi_thieu: "15",
  };
}

// Chuan hoa chuoi de tim kiem khong phan biet chu hoa, chu thuong va dau tieng Viet.
function chuanHoaTimKiem(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLocaleLowerCase("vi")
    .trim();
}

// Dropdown co o tim kiem, dung cho mon hoc va phong hoc.
function TimKiemDropdown({
  options = [],
  value = "",
  onChange,
  placeholder = "Nhap de tim kiem...",
  emptyText = "Khong tim thay du lieu.",
  required = false,
  allowClear = false,
  clearLabel = "-- Khong chon --",
}) {
  const [dangMo, setDangMo] = useState(false);
  const [tuKhoa, setTuKhoa] = useState("");
  const wrapperRef = useRef(null);

  const tuyChonDaChon = useMemo(
    () => options.find((item) => String(item.value) === String(value)),
    [options, value]
  );

  const danhSachLoc = useMemo(() => {
    const keyword = chuanHoaTimKiem(tuKhoa);
    if (!keyword) return options;

    return options.filter((item) =>
      chuanHoaTimKiem(`${item.label} ${item.searchText || ""}`).includes(keyword)
    );
  }, [options, tuKhoa]);

  useEffect(() => {
    function xuLyClickBenNgoai(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setDangMo(false);
        setTuKhoa("");
      }
    }

    document.addEventListener("mousedown", xuLyClickBenNgoai);
    return () => {
      document.removeEventListener("mousedown", xuLyClickBenNgoai);
    };
  }, []);

  function chonGiaTri(item) {
    onChange(String(item.value ?? ""));
    setTuKhoa("");
    setDangMo(false);
  }

  function xuLyPhim(event) {
    if (event.key === "Escape") {
      setDangMo(false);
      setTuKhoa("");
      return;
    }

    if (event.key === "Enter" && dangMo) {
      const tuongDoiChinhXac = danhSachLoc.find(
        (item) => chuanHoaTimKiem(item.label) === chuanHoaTimKiem(tuKhoa)
      );

      if (tuongDoiChinhXac || danhSachLoc.length === 1) {
        event.preventDefault();
        chonGiaTri(tuongDoiChinhXac || danhSachLoc[0]);
      }
    }
  }

  const styleMenu = {
    position: "absolute",
    top: "calc(100% + 4px)",
    left: 0,
    right: 0,
    maxHeight: 240,
    overflowY: "auto",
    background: "var(--surface, #ffffff)",
    color: "var(--ink, #222222)",
    border: "1px solid var(--line, #d1d5db)",
    borderRadius: 8,
    boxShadow: "0 6px 18px rgba(0, 0, 0, 0.14)",
    zIndex: 3000,
  };

  const styleMuc = {
    display: "block",
    width: "100%",
    padding: "10px 12px",
    border: 0,
    borderBottom: "1px solid var(--line, #eeeeee)",
    textAlign: "left",
    background: "transparent",
    color: "var(--ink, #222222)",
    cursor: "pointer",
    fontSize: 14,
  };

  return (
    <div ref={wrapperRef} style={{ position: "relative", width: "100%" }}>
      <input
        type="text"
        value={dangMo ? tuKhoa : tuyChonDaChon?.label || ""}
        placeholder={placeholder}
        autoComplete="off"
        required={required}
        aria-label={placeholder}
        aria-expanded={dangMo}
        aria-autocomplete="list"
        role="combobox"
        onFocus={() => {
          setTuKhoa("");
          setDangMo(true);
        }}
        onChange={(event) => {
          setTuKhoa(event.target.value);
          setDangMo(true);
          // Khi nguoi dung bat dau tim gia tri moi, bo gia tri cu de tranh gui nham ID cu.
          if (value) onChange("");
        }}
        onKeyDown={xuLyPhim}
        style={{ width: "100%", boxSizing: "border-box" }}
      />

      {dangMo && (
        <div role="listbox" style={styleMenu}>
          {allowClear && (
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => chonGiaTri({ value: "" })}
              style={styleMuc}
            >
              {clearLabel}
            </button>
          )}

          {danhSachLoc.length > 0 ? (
            danhSachLoc.map((item) => {
              const daChon = String(item.value) === String(value);
              return (
                <button
                  key={item.value}
                  type="button"
                  role="option"
                  aria-selected={daChon}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => chonGiaTri(item)}
                  style={{
                    ...styleMuc,
                    background: daChon ? "rgba(59, 130, 246, 0.12)" : "transparent",
                  }}
                >
                  {item.label}
                </button>
              );
            })
          ) : (
            <div style={{ padding: 12, color: "var(--ink-soft, #777777)", fontSize: 13 }}>
              {emptyText}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function QuanTriLopHocPhan() {
  const [danhSachHocKy, setDanhSachHocKy] = useState([]);
  const [hocKyLoc, setHocKyLoc] = useState("");
  const [daKhoiTao, setDaKhoiTao] = useState(false);

  const [lopNguon, setLopNguon] = useState(null);
  const [maLopMoi, setMaLopMoi] = useState("");
  const [hocKyMoi, setHocKyMoi] = useState("");

  const [dangSaoChep, setDangSaoChep] = useState(false);
  const [loiSaoChep, setLoiSaoChep] = useState("");
  const [thongBao, setThongBao] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  const [danhSachMon, setDanhSachMon] = useState([]);
  const [danhSachGV, setDanhSachGV] = useState([]);
  const [danhSachPhong, setDanhSachPhong] = useState([]);

  const [moTaoHangLoat, setMoTaoHangLoat] = useState(false);
  const [hocKyTao, setHocKyTao] = useState("");
  const [soLuongTao, setSoLuongTao] = useState(1);
  const [duLieuLop, setDuLieuLop] = useState([]);

  const [dangTaoHangLoat, setDangTaoHangLoat] = useState(false);
  const [loiTaoHangLoat, setLoiTaoHangLoat] = useState("");

  // Tải dữ liệu ban đầu và xác định học kỳ mặc định
  useEffect(() => {
    let alive = true;

    const toArray = (data) =>
      Array.isArray(data) ? data : data?.results || [];

    async function taiDuLieuBanDau() {
      try {
        const [hk, mon, gv, phong] = await Promise.all([
          quanTriApi.layDanhSach("hocKy"),
          quanTriApi.layDanhSach("monHoc"),
          quanTriApi.layDanhSach("giangVien"),
          quanTriApi.layDanhSach("phongHoc"),
        ]);

        if (!alive) return;

        const list = toArray(hk);

        setDanhSachHocKy(list);
        setDanhSachMon(toArray(mon));
        setDanhSachGV(toArray(gv));
        setDanhSachPhong(toArray(phong));

        const active =
          list.find(
            (item) =>
              item.dang_mo_dang_ky && laHocKyConDungDuoc(item)
          ) || list.find(laHocKyConDungDuoc);

        setHocKyLoc(active ? String(active.id) : "");
      } catch (err) {
        if (alive) {
          console.error("Lỗi tải dữ liệu lớp học phần:", err);
        }
      } finally {
        if (alive) {
          setDaKhoiTao(true);
        }
      }
    }

    taiDuLieuBanDau();

    return () => {
      alive = false;
    };
  }, []);

  // Chỉ lọc theo học kỳ sau khi đã khởi tạo xong
  const queryParams = useMemo(
    () => (hocKyLoc ? { hoc_ky: hocKyLoc } : {}),
    [hocKyLoc]
  );

  const hocKyDichHopLe = danhSachHocKy.filter(
    (hk) =>
      laHocKyConDungDuoc(hk) &&
      String(hk.id) !== String(lopNguon?.hoc_ky)
  );

  // Danh sach mon hoc, giang vien va phong hoc cho dropdown tim kiem.
  const tuyChonMonHoc = useMemo(
    () =>
      danhSachMon.map((mon) => ({
        value: String(mon.id),
        label: `${mon.ma_mon || ""} - ${mon.ten_mon || ""}`,
        searchText: `${mon.ma_mon || ""} ${mon.ten_mon || ""}`,
      })),
    [danhSachMon]
  );

  const tuyChonPhongHoc = useMemo(
    () =>
      danhSachPhong.map((phong) => ({
        value: String(phong.id),
        label: `${phong.ma_phong || ""} - ${phong.suc_chua ?? "—"} chỗ`,
        searchText: `${phong.ma_phong || ""} ${phong.suc_chua ?? ""}`,
      })),
    [danhSachPhong]
  );

  const tuyChonGiangVien = useMemo(
    () =>
      danhSachGV.map((gv) => ({
        value: String(gv.id),
        label: gv.ma_gv
          ? `${gv.ma_gv} - ${gv.ho_ten || ""}`
          : (gv.ho_ten || `Giảng viên ${gv.id}`),
        searchText: `${gv.ma_gv || ""} ${gv.ho_ten || ""}`,
      })),
    [danhSachGV]
  );

  async function moFormTaoHangLoat() {
    const hocKyMacDinh =
      danhSachHocKy.find(
        (hk) =>
          hk.dang_mo_dang_ky && laHocKyConDungDuoc(hk)
      ) || danhSachHocKy.find(laHocKyConDungDuoc);

    setHocKyTao(
      hocKyMacDinh ? String(hocKyMacDinh.id) : ""
    );

    setSoLuongTao(1);
    setDuLieuLop([taoDongLop()]);
    setLoiTaoHangLoat("");
    setMoTaoHangLoat(true);

    try {
      const response = await quanTriApi.layDanhSach("monHoc");

      const danhSachMoi = Array.isArray(response)
        ? response
        : response?.results || [];

      setDanhSachMon(danhSachMoi);
    } catch (error) {
      console.error("Lỗi tải lại danh sách môn học:", error);
    }
  }

  function thayDoiSoLuong(value) {
    const count = Math.min(5, Math.max(1, Number(value) || 1));

    setSoLuongTao(count);

    setDuLieuLop((old) =>
      Array.from(
        { length: count },
        (_, index) => old[index] || taoDongLop()
      )
    );
  }

  function capNhatDongLop(index, field, value) {
    setDuLieuLop((old) =>
      old.map((row, i) =>
        i === index ? { ...row, [field]: value } : row
      )
    );
  }

  async function xacNhanTaoHangLoat(e) {
    e.preventDefault();
    setLoiTaoHangLoat("");

    if (!hocKyTao) {
      setLoiTaoHangLoat("Vui lòng chọn học kỳ.");
      return;
    }

    const dongThieuMon = duLieuLop.findIndex(
      (row) =>
        !row.mon_hoc ||
        !danhSachMon.some(
          (mon) => String(mon.id) === String(row.mon_hoc)
        )
    );

    if (dongThieuMon !== -1) {
      setLoiTaoHangLoat(
        `Vui lòng tìm và chọn môn học hợp lệ cho lớp ${dongThieuMon + 1}.`
      );
      return;
    }

    const dongPhongKhongHopLe = duLieuLop.findIndex(
      (row) =>
        row.phong_hoc &&
        !danhSachPhong.some(
          (phong) => String(phong.id) === String(row.phong_hoc)
        )
    );

    if (dongPhongKhongHopLe !== -1) {
      setLoiTaoHangLoat(
        `Phòng học của lớp ${dongPhongKhongHopLe + 1} không hợp lệ. Vui lòng chọn lại.`
      );
      return;
    }

    setDangTaoHangLoat(true);

    try {
      const payload = duLieuLop.map((row) => ({
        ...row,
        mon_hoc: Number(row.mon_hoc),
        giang_vien: row.giang_vien
          ? Number(row.giang_vien)
          : null,
        phong_hoc: row.phong_hoc
          ? Number(row.phong_hoc)
          : null,
        thu: Number(row.thu),
        ca: Number(row.ca),
        si_so_toi_da: Number(row.si_so_toi_da),
        si_so_toi_thieu: Number(row.si_so_toi_thieu),
      }));

      const result = await taoLopHocPhanHangLoat(
        Number(hocKyTao),
        payload
      );

      const maLop = result
        .map((item) => item.ma_lop)
        .join(", ");

      setThongBao(`Đã tạo ${result.length} lớp: ${maLop}`);
      setHocKyLoc(hocKyTao);
      setReloadKey((n) => n + 1);
      setMoTaoHangLoat(false);
    } catch (err) {
      setLoiTaoHangLoat(
        err.message || "Không thể tạo các lớp học phần."
      );
    } finally {
      setDangTaoHangLoat(false);
    }
  }

  function moSaoChep(lop) {
    setLoiSaoChep("");
    setThongBao("");
    setLopNguon(lop);

    const target = danhSachHocKy.find(
      (hk) =>
        laHocKyConDungDuoc(hk) &&
        String(hk.id) !== String(lop.hoc_ky)
    );

    setHocKyMoi(target ? String(target.id) : "");

    setMaLopMoi(
      `${String(lop.ma_lop || "LOP").slice(0, 23)}-M${
        target?.id || "NEW"
      }`.slice(0, 30)
    );
  }

  async function xacNhanSaoChep(e) {
    e.preventDefault();

    if (!lopNguon) return;

    setDangSaoChep(true);
    setLoiSaoChep("");

    try {
      const lopMoi = await saoChepLopHocPhan(
        lopNguon.id,
        {
          ma_lop: maLopMoi.trim(),
          hoc_ky: Number(hocKyMoi),
        }
      );

      setThongBao(
        `Đã tạo lớp ${lopMoi.ma_lop} trong ${lopMoi.hoc_ky_hien_thi}`
      );

      setHocKyLoc(String(lopMoi.hoc_ky));
      setReloadKey((n) => n + 1);
      setLopNguon(null);
    } catch (err) {
      setLoiSaoChep(
        err.message || "Không sao chép được lớp."
      );
    } finally {
      setDangSaoChep(false);
    }
  }

  const toolbarExtra = (
    <label className="field-inline-label">
      Lọc học kỳ
      <select
        value={hocKyLoc}
        onChange={(e) => setHocKyLoc(e.target.value)}
        aria-label="Lọc lớp theo học kỳ"
      >
        <option value="">Tất cả học kỳ</option>

        {danhSachHocKy.map((hk) => (
          <option key={hk.id} value={hk.id}>
            {hk.ten_hien_thi || `${hk.loai} - ${hk.nam_hoc}`}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      {thongBao && (
        <div
          className="alert success"
          role="status"
          style={{ marginBottom: 12 }}
        >
          {thongBao}
        </div>
      )}

      {!daKhoiTao ? (
        <div className="table-loading">
          Đang tải dữ liệu học kỳ...
        </div>
      ) : (
        <QuanTriTable
          loai="lopHocPhan"
          tieuDe="Lớp học phần"
          queryParams={queryParams}
          toolbarExtra={toolbarExtra}
          onAddClick={moFormTaoHangLoat}
          addButtonLabel="+ Thêm lớp học phần"
          reloadKey={reloadKey}
          disableEditRow={(row) =>
            Boolean(row.hoc_ky_da_chot)
          }
          rowActions={[
            {
              label: "Sao chép",
              onClick: moSaoChep,
            },
          ]}
          columns={[
            {
              key: "ma_lop",
              label: "Mã lớp",
              mono: true,
            },
            {
              key: "hoc_ky_hien_thi",
              label: "Học kỳ",
            },
            {
              key: "ten_mon",
              label: "Môn học",
            },
            {
              key: "thu",
              label: "Thứ",
              render: (b) => THU_LABEL[b.thu] || "—",
            },
            {
              key: "ca_hien_thi",
              label: "Ca học",
            },
            {
              key: "si_so",
              label: "Sĩ số",
              render: (b) =>
                `${b.si_so_da_dang_ky}/${b.si_so_toi_da}`,
            },
            {
              key: "trang_thai_hien_thi",
              label: "Trạng thái",
              render: (b) => (
                <span
                  className={`status-pill ${
                    b.trang_thai_hien_thi === "Đang mở"
                      ? "status-open"
                      : b.trang_thai_hien_thi === "Đã hủy"
                        ? "status-cancelled"
                        : b.trang_thai_hien_thi === "Đã đầy"
                          ? "status-full"
                          : "status-closed"
                  }`}
                >
                  {b.trang_thai_hien_thi ||
                    (b.da_huy ? "Đã hủy" : "Chưa rõ")}
                </span>
              ),
            },
          ]}
          fields={[
            {
              name: "ma_lop",
              label: "Mã lớp",
              required: true,
            },
            {
              name: "hoc_ky",
              label: "Học kỳ",
              remoteLoai: "hocKy",
              remoteLabelKey: "ten_hien_thi",
              required: true,
            },
            {
              name: "mon_hoc",
              label: "Môn học",
              remoteLoai: "monHoc",
              remoteLabelKey: "ten_mon",
              required: true,
            },
            {
              name: "giang_vien",
              label: "Giảng viên",
              remoteLoai: "giangVien",
              remoteLabelKey: "ho_ten",
            },
            {
              name: "phong_hoc",
              label: "Phòng học",
              remoteLoai: "phongHoc",
              remoteLabelKey: "ma_phong",
            },
            {
              name: "thu",
              label: "Thứ",
              type: "select",
              required: true,
              options: [
                { value: 2, label: "Thứ 2" },
                { value: 3, label: "Thứ 3" },
                { value: 4, label: "Thứ 4" },
                { value: 5, label: "Thứ 5" },
                { value: 6, label: "Thứ 6" },
                { value: 7, label: "Thứ 7" },
                { value: 8, label: "Chủ nhật" },
              ],
            },
            {
              name: "ca",
              label: "Ca học",
              type: "select",
              required: true,
              options: [
                { value: 1, label: "Ca 1 (07:00 - 09:15)" },
                { value: 2, label: "Ca 2 (09:30 - 11:45)" },
                { value: 3, label: "Ca 3 (13:00 - 15:15)" },
                { value: 4, label: "Ca 4 (15:30 - 17:45)" },
              ],
            },
            {
              name: "si_so_toi_da",
              label: "Sĩ số tối đa",
              type: "number",
              required: true,
            },
            {
              name: "si_so_toi_thieu",
              label: "Sĩ số tối thiểu (dưới mức này tự hủy khi đóng đăng ký)",
              type: "number",
              required: true,
            },
          ]}
        />
      )}

      {lopNguon && (
        <div
          className="modal-backdrop"
          onClick={() =>
            !dangSaoChep && setLopNguon(null)
          }
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="copy-class-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="copy-class-title">
              Sao chép lớp sang học kỳ khác
            </h3>

            <p className="hint">
              Sao chép lịch, môn, giảng viên, phòng và sĩ số.
              Hệ thống tạo lớp mới; không sao chép đăng ký
              hay kết quả học tập.
            </p>

            <p>
              <strong>Lớp nguồn:</strong> {lopNguon.ma_lop} ·{" "}
              {lopNguon.ten_mon}
            </p>

            {loiSaoChep && (
              <div className="alert" role="alert">
                {loiSaoChep}
              </div>
            )}

            <form onSubmit={xacNhanSaoChep}>
              <div className="field">
                <label htmlFor="copy-class-code">
                  Mã lớp mới
                </label>
                <input
                  id="copy-class-code"
                  value={maLopMoi}
                  onChange={(e) =>
                    setMaLopMoi(e.target.value)
                  }
                  maxLength={30}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="copy-class-term">
                  Học kỳ đích
                </label>

                <select
                  id="copy-class-term"
                  value={hocKyMoi}
                  onChange={(e) =>
                    setHocKyMoi(e.target.value)
                  }
                  required
                >
                  <option value="">
                    -- Chọn học kỳ chưa chốt --
                  </option>

                  {hocKyDichHopLe.map((hk) => (
                    <option key={hk.id} value={hk.id}>
                      {hk.ten_hien_thi ||
                        `${hk.loai} - ${hk.nam_hoc}`}
                    </option>
                  ))}
                </select>
              </div>

              {!hocKyDichHopLe.length && (
                <p className="hint">
                  Chưa có học kỳ đích nào còn hợp lệ.
                  Hãy tạo học kỳ mới trước.
                </p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setLopNguon(null)}
                  disabled={dangSaoChep}
                >
                  Đóng
                </button>

                <button
                  type="submit"
                  className="btn-primary modal-save-button"
                  disabled={
                    dangSaoChep || !hocKyDichHopLe.length
                  }
                >
                  {dangSaoChep
                    ? "Đang sao chép…"
                    : "Tạo lớp mới"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {moTaoHangLoat && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!dangTaoHangLoat) {
              setMoTaoHangLoat(false);
            }
          }}
        >
          <div
            className="modal-card bulk-class-modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Thêm lớp học phần</h3>

            <form onSubmit={xacNhanTaoHangLoat}>
              <div className="field">
                <label>Học kỳ</label>

                <select
                  value={hocKyTao}
                  onChange={(e) =>
                    setHocKyTao(e.target.value)
                  }
                  required
                >
                  <option value="">
                    -- Chọn học kỳ --
                  </option>

                  {danhSachHocKy
                    .filter(laHocKyConDungDuoc)
                    .map((hk) => (
                      <option key={hk.id} value={hk.id}>
                        {hk.ten_hien_thi}
                      </option>
                    ))}
                </select>
              </div>

              <div className="field">
                <label>Số lượng lớp</label>

                <select
                  value={soLuongTao}
                  onChange={(e) =>
                    thayDoiSoLuong(e.target.value)
                  }
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} lớp
                    </option>
                  ))}
                </select>
              </div>

              {duLieuLop.map((row, index) => (
                <section
                  className="bulk-class-row"
                  key={index}
                >
                  <h4>Thông tin lớp {index + 1}</h4>

                  <div className="field">
                    <label>Môn học</label>

                    <TimKiemDropdown
                      options={tuyChonMonHoc}
                      value={row.mon_hoc}
                      placeholder="Tìm theo mã hoặc tên môn học..."
                      emptyText="Không tìm thấy môn học."
                      required
                      onChange={(value) =>
                        capNhatDongLop(index, "mon_hoc", value)
                      }
                    />
                  </div>

                  <div className="field">
                    <label>Giảng viên</label>

                    <TimKiemDropdown
                      options={tuyChonGiangVien}
                      value={row.giang_vien}
                      placeholder="Tìm theo mã hoặc họ tên giảng viên..."
                      emptyText="Không tìm thấy giảng viên."
                      onChange={(value) =>
                        capNhatDongLop(index, "giang_vien", value)
                      }
                    />
                  </div>

                    <div className="field">
                      <label>Phòng học</label>

                      <TimKiemDropdown
                        options={tuyChonPhongHoc}
                        value={row.phong_hoc}
                        placeholder="Tìm theo mã phòng..."
                        emptyText="Không tìm thấy phòng học."
                        onChange={(value) =>
                          capNhatDongLop(index, "phong_hoc", value)
                        }
                      />
                    </div>

                  <div className="field">
                    <label>Thứ học</label>

                    <select
                      value={row.thu}
                      onChange={(e) =>
                        capNhatDongLop(
                          index,
                          "thu",
                          e.target.value
                        )
                      }
                    >
                      {Object.entries(THU_LABEL).map(
                        ([value, label]) => (
                          <option
                            key={value}
                            value={value}
                          >
                            {label}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="field">
                    <label>Ca học</label>

                    <select
                      value={row.ca}
                      onChange={(e) =>
                        capNhatDongLop(
                          index,
                          "ca",
                          e.target.value
                        )
                      }
                    >
                      <option value="1">Ca 1</option>
                      <option value="2">Ca 2</option>
                      <option value="3">Ca 3</option>
                      <option value="4">Ca 4</option>
                    </select>
                  </div>

                  <div className="field">
                    <label>Sĩ số tối đa</label>

                    <input
                      type="number"
                      min="1"
                      value={row.si_so_toi_da}
                      onChange={(e) =>
                        capNhatDongLop(
                          index,
                          "si_so_toi_da",
                          e.target.value
                        )
                      }
                      required
                    />
                  </div>

                  <div className="field">
                    <label>Sĩ số tối thiểu</label>

                    <input
                      type="number"
                      min="0"
                      value={row.si_so_toi_thieu}
                      onChange={(e) =>
                        capNhatDongLop(
                          index,
                          "si_so_toi_thieu",
                          e.target.value
                        )
                      }
                      required
                    />
                  </div>
                </section>
              ))}

              {loiTaoHangLoat && (
                <div className="alert" role="alert">
                  {loiTaoHangLoat}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    setMoTaoHangLoat(false)
                  }
                  disabled={dangTaoHangLoat}
                >
                  Hủy
                </button>

                <button
                  type="submit"
                  className="btn-primary modal-save-button"
                  disabled={dangTaoHangLoat}
                >
                  {dangTaoHangLoat
                    ? "Đang tạo..."
                    : `Tạo ${soLuongTao} lớp`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
