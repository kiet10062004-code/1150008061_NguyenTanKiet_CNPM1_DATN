import { useState } from "react";
import QuanTriTable from "../../components/QuanTriTable";
import { taoSinhVienHangLoat } from "../../api/academicApi";

const DUOI_FILE_HOP_LE = ["csv"];

function tachDongCSV(line) {
  const delimiter = line.includes("\t")
    ? "\t"
    : line.includes(";") && !line.includes(",")
      ? ";"
      : ",";

  const result = [];
  let value = "";
  let quoted = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];

    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        value += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      result.push(value.trim());
      value = "";
    } else {
      value += char;
    }
  }

  result.push(value.trim());
  return result;
}

function docDanhSach(text) {
  const rows = text
    .replace(/^\uFEFF/, "") // bỏ BOM nếu file CSV có
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!rows.length) {
    throw new Error("Danh sách sinh viên đang trống.");
  }

  const first = tachDongCSV(rows[0]);
  const coTieuDe =
    first[0]?.toLowerCase().includes("mssv") ||
    first[0]?.toLowerCase().includes("mã sinh viên");

  const dataRows = coTieuDe ? rows.slice(1) : rows;

  if (!dataRows.length) {
    throw new Error("Không có dòng sinh viên nào (chỉ có dòng tiêu đề).");
  }

  const danhSach = dataRows.map((line, index) => {
    const cells = tachDongCSV(line);

    if (cells.length < 2 || !cells[0] || !cells[1]) {
      throw new Error(
        `Dòng ${index + (coTieuDe ? 2 : 1)} phải có MSSV và họ tên.`
      );
    }

    return {
      mssv: cells[0],
      ho_ten: cells[1],
    };
  });

  // Kiểm tra trùng MSSV ngay trong file
  const daThay = new Set();
  for (const sv of danhSach) {
    if (daThay.has(sv.mssv)) {
      throw new Error(`MSSV ${sv.mssv} bị trùng trong danh sách.`);
    }
    daThay.add(sv.mssv);
  }

  return danhSach;
}

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

async function docFileThanhText(file) {
  const duoi = file.name.split(".").pop().toLowerCase();

  if (!DUOI_FILE_HOP_LE.includes(duoi)) {
    throw new Error("Chỉ chấp nhận file .csv.");
  }

  return file.text();
}

export default function QuanTriSinhVien() {
  const [moNhapHangLoat, setMoNhapHangLoat] = useState(false);
  const [noiDung, setNoiDung] = useState("");
  const [dangTao, setDangTao] = useState(false);
  const [loi, setLoi] = useState("");
  const [ketQua, setKetQua] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [daTai, setDaTai] = useState(false);
  const [daCopy, setDaCopy] = useState(false);

  async function docFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await docFileThanhText(file);
      setNoiDung(text);
      setLoi("");
    } catch (err) {
      setLoi(err.message || "Không đọc được file. Vui lòng thử lại.");
    }

    e.target.value = "";
  }

  async function xuLyTaoHangLoat(e) {
    e.preventDefault();

    setLoi("");

    let danhSach;

    try {
      danhSach = docDanhSach(noiDung);
    } catch (err) {
      setLoi(err.message);
      return;
    }

    if (danhSach.length > 500) {
      setLoi("Mỗi lần chỉ được thêm tối đa 500 sinh viên.");
      return;
    }

    if (
      !window.confirm(
        `Bạn chuẩn bị tạo ${danhSach.length} sinh viên và tài khoản tương ứng. Tiếp tục?`
      )
    ) {
      return;
    }

    setDangTao(true);

    try {
      const result = await taoSinhVienHangLoat(danhSach);
      setKetQua(result);
      setDaTai(false);
      setDaCopy(false);
      setNoiDung("");
      setReloadKey((old) => old + 1);
    } catch (err) {
      setLoi(err.message || "Không thể tạo danh sách sinh viên.");
    } finally {
      setDangTao(false);
    }
  }

  function xuatTaiKhoan() {
    if (!ketQua?.tai_khoan?.length) return;

    const headers = [
      "MSSV",
      "Ho ten",
      "Ten dang nhap",
      "Mat khau khoi tao",
    ];

    const csv =
      "\uFEFF" +
      [
        headers,
        ...ketQua.tai_khoan.map((item) => [
          item.mssv,
          item.ho_ten,
          item.username,
          item.mat_khau_khoi_tao,
        ]),
      ]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");

    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8;" })
    );

    const a = document.createElement("a");
    a.href = url;
    a.download = "tai-khoan-sinh-vien.csv";
    a.click();

    URL.revokeObjectURL(url);
    setDaTai(true);
  }

  async function copyTaiKhoan() {
    if (!ketQua?.tai_khoan?.length) return;

    const text = [
      ["MSSV", "Họ tên", "Tên đăng nhập", "Mật khẩu khởi tạo"].join("\t"),
      ...ketQua.tai_khoan.map((item) =>
        [item.mssv, item.ho_ten, item.username, item.mat_khau_khoi_tao].join("\t")
      ),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setDaCopy(true);
    } catch {
      setLoi("Không copy được. Hãy dùng nút tải CSV.");
    }
  }

  function dongModal() {
    if (ketQua?.tai_khoan?.length && !daTai && !daCopy) {
      const chacChan = window.confirm(
        "Bạn CHƯA tải hoặc copy danh sách tài khoản. " +
          "Mật khẩu khởi tạo sẽ không xem lại được sau khi đóng. Vẫn đóng?"
      );
      if (!chacChan) return;
    }

    setMoNhapHangLoat(false);
    setKetQua(null);
    setLoi("");
    setNoiDung("");
  }

  return (
    <>
      <QuanTriTable
        loai="sinhVien"
        tieuDe="Sinh viên"
        reloadKey={reloadKey}
        toolbarExtra={
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setMoNhapHangLoat(true);
              setLoi("");
              setKetQua(null);
            }}
          >
            + Thêm nhiều sinh viên
          </button>
        }
        columns={[
          { key: "mssv", label: "MSSV", mono: true },
          { key: "ho_ten", label: "Họ tên" },
          { key: "ten_dang_nhap", label: "Tên đăng nhập", mono: true },
        ]}
        fields={[
          { name: "mssv", label: "MSSV", required: true },
          { name: "ho_ten", label: "Họ tên", required: true },
          { name: "username", label: "Tên đăng nhập" },
          {
            name: "password",
            label: "Mật khẩu",
            type: "password",
          },
        ]}
      />

      {moNhapHangLoat && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!ketQua) dongModal(); ền
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            {!ketQua ? (
              <>
                <h3>Thêm nhiều sinh viên</h3>

                <p className="hint">
                  Chọn file .csv (cột 1: MSSV, cột 2: Họ tên),
                  hoặc nhập trực tiếp vào ô bên dưới.
                </p>

                <div className="field">
                  <label>Chọn file CSV</label>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={docFile}
                  />
                </div>

                <div className="field">
                  <label>Danh sách sinh viên</label>
                  <textarea
                    rows={10}
                    value={noiDung}
                    onChange={(e) => setNoiDung(e.target.value)}
                    placeholder={
                      "MSSV,Họ tên\n" +
                      "22500001,Nguyễn Văn A\n" +
                      "22500002,Trần Văn B\n" +
                      "22500003,Lê Thị C"
                    }
                  />
                </div>

                <p className="hint">
                  Tối đa 500 sinh viên/lần. Có thể dùng dấu phẩy,
                  dấu chấm phẩy hoặc Tab để phân cách.
                </p>

                {loi && (
                  <div className="alert" role="alert">
                    {loi}
                  </div>
                )}

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={dongModal}
                    disabled={dangTao}
                  >
                    Hủy
                  </button>

                  <button
                    type="button"
                    className="btn-primary"
                    onClick={xuLyTaoHangLoat}
                    disabled={dangTao || !noiDung.trim()}
                  >
                    {dangTao ? "Đang tạo..." : "Tạo sinh viên"}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3>Tạo tài khoản thành công</h3>

                <div className="alert success" role="status">
                  Đã tạo {ketQua.so_luong_tao ?? ketQua.tai_khoan?.length ?? 0}{" "}
                  sinh viên và tài khoản.
                </div>

                <p className="hint">
                  Hãy tải file CSV hoặc copy danh sách này trước khi đóng.
                  Mật khẩu khởi tạo sẽ không xem lại được sau đó.
                </p>

                {loi && (
                  <div className="alert" role="alert">
                    {loi}
                  </div>
                )}

                {!!ketQua.tai_khoan?.length && (
                  <div style={{ maxHeight: 260, overflow: "auto", margin: "12px 0" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: "left", padding: 6 }}>MSSV</th>
                          <th style={{ textAlign: "left", padding: 6 }}>Họ tên</th>
                          <th style={{ textAlign: "left", padding: 6 }}>Tên đăng nhập</th>
                          <th style={{ textAlign: "left", padding: 6 }}>Mật khẩu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ketQua.tai_khoan.map((item) => (
                          <tr key={item.mssv}>
                            <td style={{ padding: 6, fontFamily: "monospace" }}>{item.mssv}</td>
                            <td style={{ padding: 6 }}>{item.ho_ten}</td>
                            <td style={{ padding: 6, fontFamily: "monospace" }}>{item.username}</td>
                            <td style={{ padding: 6, fontFamily: "monospace" }}>{item.mat_khau_khoi_tao}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={dongModal}
                  >
                    Đóng
                  </button>

                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={copyTaiKhoan}
                    disabled={!ketQua.tai_khoan?.length}
                  >
                    {daCopy ? "Đã copy" : "Copy danh sách"}
                  </button>

                  <button
                    type="button"
                    className="btn-primary"
                    onClick={xuatTaiKhoan}
                    disabled={!ketQua.tai_khoan?.length}
                  >
                    {daTai ? "Đã tải" : "Xuất danh sách tài khoản CSV"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}