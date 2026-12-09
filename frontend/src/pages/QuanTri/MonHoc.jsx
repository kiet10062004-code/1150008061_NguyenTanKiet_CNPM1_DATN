
import { useState } from "react";
import QuanTriTable from "../../components/QuanTriTable";
import { quanTriApi } from "../../api/academicApi";

function layMangDuLieu(phanHoi) {
  if (Array.isArray(phanHoi)) return phanHoi;
  if (Array.isArray(phanHoi?.results)) return phanHoi.results;
  return [];
}

export default function QuanTriMonHoc() {
  const [monDangChon, setMonDangChon] = useState(null);
  const [danhSachMon, setDanhSachMon] = useState([]);
  const [danhSachTienQuyet, setDanhSachTienQuyet] = useState([]);
  const [monTienQuyetChon, setMonTienQuyetChon] = useState("");
  const [ghiChu, setGhiChu] = useState("");
  const [dangTai, setDangTai] = useState(false);
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState("");

  async function moCuaSoTienQuyet(monHoc) {
    setMonDangChon(monHoc);
    setMonTienQuyetChon("");
    setGhiChu("");
    setLoi("");
    setDangTai(true);

    try {
      const [monHocResponse, tienQuyetResponse] = await Promise.all([
        quanTriApi.layDanhSach("monHoc"),
        quanTriApi.layDanhSach("monTienQuyet"),
      ]);

      setDanhSachMon(layMangDuLieu(monHocResponse));
      setDanhSachTienQuyet(layMangDuLieu(tienQuyetResponse));
    } catch (err) {
      setLoi(err.message || "Không tải được dữ liệu môn tiên quyết.");
    } finally {
      setDangTai(false);
    }
  }

  async function themTienQuyet() {
    if (!monTienQuyetChon) {
      setLoi("Vui lòng chọn môn học tiên quyết.");
      return;
    }

    const monTienQuyetId = Number(monTienQuyetChon);

    if (monTienQuyetId === Number(monDangChon.id)) {
      setLoi("Một môn học không thể là tiên quyết của chính nó.");
      return;
    }

    const daTonTai = danhSachTienQuyet.some(
      (item) =>
        Number(item.mon_hoc) === Number(monDangChon.id) &&
        Number(item.mon_tien_quyet) === monTienQuyetId
    );

    if (daTonTai) {
      setLoi("Môn tiên quyết này đã được thiết lập.");
      return;
    }

    setDangLuu(true);
    setLoi("");

    try {
      await quanTriApi.tao("monTienQuyet", {
        mon_hoc: monDangChon.id,
        mon_tien_quyet: monTienQuyetId,
        ghi_chu: ghiChu.trim(),
      });

      const phanHoi = await quanTriApi.layDanhSach("monTienQuyet");
      setDanhSachTienQuyet(layMangDuLieu(phanHoi));
      setMonTienQuyetChon("");
      setGhiChu("");
    } catch (err) {
      setLoi(err.message || "Không thể thêm môn tiên quyết.");
    } finally {
      setDangLuu(false);
    }
  }

  async function xoaTienQuyet(id) {
    if (!window.confirm("Bạn có chắc muốn xóa điều kiện tiên quyết này?")) {
      return;
    }

    setLoi("");
    setDangLuu(true);

    try {
      await quanTriApi.xoa("monTienQuyet", id);

      setDanhSachTienQuyet((prev) =>
        prev.filter((item) => item.id !== id)
      );
    } catch (err) {
      setLoi(err.message || "Không thể xóa môn tiên quyết.");
    } finally {
      setDangLuu(false);
    }
  }

  const danhSachCuaMonDangChon = danhSachTienQuyet.filter(
    (item) => Number(item.mon_hoc) === Number(monDangChon?.id)
  );

  const cacMonCoTheChon = danhSachMon.filter(
    (mon) =>
      Number(mon.id) !== Number(monDangChon?.id) &&
      !danhSachCuaMonDangChon.some(
        (item) => Number(item.mon_tien_quyet) === Number(mon.id)
      )
  );

  return (
    <>
      <QuanTriTable
        loai="monHoc"
        tieuDe="Môn học"
        columns={[
          { key: "ma_mon", label: "Mã môn", mono: true },
          { key: "ten_mon", label: "Tên môn" },
          { key: "so_tin_chi", label: "Số tín chỉ" },
        ]}
        fields={[
          { name: "ma_mon", label: "Mã môn", required: true },
          { name: "ten_mon", label: "Tên môn", required: true },
          {
            name: "so_tin_chi",
            label: "Số tín chỉ",
            type: "number",
            required: true,
          },
        ]}
        rowActions={[
          {
            label: "Thiết lập tiên quyết",
            className: "icon-btn",
            onClick: moCuaSoTienQuyet,
          },
        ]}
      />

      {monDangChon && (
        <div
          className="modal-backdrop"
          onClick={() => setMonDangChon(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tien-quyet-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="tien-quyet-title">
              Thiết lập môn tiên quyết
            </h3>

            <p>
              Môn học: <strong>{monDangChon.ma_mon} - {monDangChon.ten_mon}</strong>
            </p>

            <p>
              Sinh viên phải hoàn thành các môn tiên quyết bên dưới trước
              khi đăng ký môn học này.
            </p>

            {loi && (
              <div className="alert" role="alert">
                {loi}
              </div>
            )}

            {dangTai ? (
              <div className="tt-empty-state">
                Đang tải dữ liệu...
              </div>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="mon-tien-quyet">
                    Chọn môn học tiên quyết
                  </label>

                  <select
                    id="mon-tien-quyet"
                    value={monTienQuyetChon}
                    onChange={(e) => setMonTienQuyetChon(e.target.value)}
                    disabled={dangLuu}
                  >
                    <option value="">-- Chọn môn học --</option>

                    {cacMonCoTheChon.map((mon) => (
                      <option key={mon.id} value={mon.id}>
                        {mon.ma_mon} - {mon.ten_mon}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="ghi-chu-tien-quyet">
                    Ghi chú (không bắt buộc)
                  </label>

                  <input
                    id="ghi-chu-tien-quyet"
                    type="text"
                    value={ghiChu}
                    onChange={(e) => setGhiChu(e.target.value)}
                    placeholder="Ví dụ: Phải đạt môn học trước"
                    disabled={dangLuu}
                  />
                </div>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={themTienQuyet}
                  disabled={dangLuu || !monTienQuyetChon}
                >
                  {dangLuu ? "Đang xử lý..." : "+ Thêm môn tiên quyết"}
                </button>

                <hr />

                <h4>Danh sách môn tiên quyết hiện tại</h4>

                {danhSachCuaMonDangChon.length === 0 ? (
                  <p>Chưa thiết lập môn tiên quyết cho môn học này.</p>
                ) : (
                  <div className="table-scroll-region">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Mã môn</th>
                          <th>Tên môn tiên quyết</th>
                          <th>Ghi chú</th>
                          <th>Thao tác</th>
                        </tr>
                      </thead>

                      <tbody>
                        {danhSachCuaMonDangChon.map((item) => {
                          const mon = danhSachMon.find(
                            (m) =>
                              Number(m.id) === Number(item.mon_tien_quyet)
                          );

                          return (
                            <tr key={item.id}>
                              <td>{mon?.ma_mon || item.ma_mon_tien_quyet || "—"}</td>
                              <td>
                                {mon?.ten_mon ||
                                  item.ten_mon_tien_quyet ||
                                  "—"}
                              </td>
                              <td>{item.ghi_chu || "—"}</td>
                              <td>
                                <button
                                  type="button"
                                  className="icon-btn danger"
                                  onClick={() => xoaTienQuyet(item.id)}
                                  disabled={dangLuu}
                                >
                                  Xóa
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setMonDangChon(null)}
                disabled={dangLuu}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
