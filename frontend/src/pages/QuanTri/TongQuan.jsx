
import { useEffect, useState } from "react";
import { layThongKeTongQuan } from "../../api/academicApi";

function dinhDangSo(value) {
  return Number(value || 0).toLocaleString("vi-VN");
}

export default function QuanTriTongQuan() {
  const [thongKe, setThongKe] = useState(null);
  const [loi, setLoi] = useState(null);

  useEffect(() => {
    let conHieuLuc = true;

    layThongKeTongQuan()
      .then((data) => {
        if (conHieuLuc) setThongKe(data);
      })
      .catch((err) => {
        if (conHieuLuc) setLoi(err.message || "Không tải được dữ liệu tổng quan.");
      });

    return () => {
      conHieuLuc = false;
    };
  }, []);

  if (loi) {
    return <div className="alert" role="alert">{loi}</div>;
  }

  if (!thongKe) {
    return <div className="admin-overview-loading">Đang tải dữ liệu tổng quan…</div>;
  }

  const lopGanDay = Array.isArray(thongKe.lop_gan_day)
    ? thongKe.lop_gan_day
    : [];

  const cacThongKe = [
    {
      label: "Môn học",
      value: thongKe.so_mon_hoc,
      note: "Tổng số môn trong hệ thống",
    },
    {
      label: "Lớp học phần",
      value: thongKe.so_lop_hoc_phan,
      note: "Tổng số lớp học phần",
    },
    {
      label: "Sinh viên",
      value: thongKe.so_sinh_vien,
      note: "Tổng số sinh viên",
    },
  ];

  return (
    <div className="admin-overview">
      <div className="admin-overview-header">
        <div>
          <h1>Tổng quan</h1>
        </div>
      </div>

      {/* Thống kê chung */}
      <section className="admin-overview-stats">
        {cacThongKe.map((item) => (
          <div className="admin-overview-stat" key={item.label}>
            <span className="admin-overview-stat-label">{item.label}</span>
            <strong>{dinhDangSo(item.value)}</strong>
            <span className="admin-overview-stat-note">{item.note}</span>
          </div>
        ))}
      </section>

      {/* Thông tin học kỳ */}
      <section className="panel admin-overview-term">
        <div className="admin-overview-term-header">
          <div>
            <span className="admin-overview-section-label">HỌC KỲ HIỆN TẠI</span>
            <h2>{thongKe.hoc_ky_hien_tai || "Chưa có học kỳ hiện tại"}</h2>
            <p>
              {thongKe.dang_mo_dang_ky
                ? "Đang mở đăng ký học phần"
                : "Hiện không mở đăng ký học phần"}
              {thongKe.gio_dong_dang_ky
                ? ` · Đóng lúc ${new Date(thongKe.gio_dong_dang_ky).toLocaleString(
                    "vi-VN",
                    { dateStyle: "short", timeStyle: "short" }
                  )}`
                : ""}
            </p>
          </div>

          <span
            className={`admin-overview-status ${
              thongKe.dang_mo_dang_ky ? "is-open" : "is-closed"
            }`}
          >
            <span />
            {thongKe.dang_mo_dang_ky ? "Đang mở" : "Đang đóng"}
          </span>
        </div>

        <div className="admin-overview-term-stats">
          <div className="admin-overview-term-stat">
            <span>Lượt đăng ký trong kỳ</span>
            <strong>{dinhDangSo(thongKe.so_luot_dang_ky_hoc_ky)}</strong>
          </div>

          <div className="admin-overview-term-stat">
            <span>Lớp đang hoạt động</span>
            <strong>{dinhDangSo(thongKe.so_lop_hoc_ky)}</strong>
          </div>

          <div className="admin-overview-term-stat">
            <span>Lớp đã hủy</span>
            <strong>{dinhDangSo(thongKe.so_lop_da_huy_hoc_ky)}</strong>
          </div>

          <div className="admin-overview-term-stat">
            <span>Giới hạn tín chỉ</span>
            <strong>{thongKe.tin_chi_toi_da ?? "—"} <small>TC</small></strong>
          </div>
        </div>
      </section>

      {/* Lớp gần đầy chỗ */}
      <section className="panel admin-overview-capacity">
        <div className="admin-overview-section-header">
          <div>
            <h2>Lớp học phần sắp đầy chỗ</h2>
            <p>
              Các lớp đã đạt từ 80% sĩ số trở lên.
            </p>
          </div>
          <span className="admin-overview-count">
            {lopGanDay.length} lớp
          </span>
        </div>

        {lopGanDay.length === 0 ? (
          <div className="admin-overview-empty">
            <strong>Chưa có lớp nào gần đầy chỗ</strong>
            <span>
              Danh sách sẽ hiển thị khi lớp học phần đạt từ 80% sĩ số trở lên.
            </span>
          </div>
        ) : (
          <div className="admin-overview-table-wrap">
            <table className="data-table admin-overview-table">
              <thead>
                <tr>
                  <th>Mã lớp</th>
                  <th>Môn học</th>
                  <th>Sĩ số đăng ký</th>
                  <th>Tình trạng</th>
                </tr>
              </thead>
              <tbody>
                {lopGanDay.map((lop) => {
                  const daDangKy = Number(lop.si_so_da_dang_ky || 0);
                  const toiDa = Number(lop.si_so_toi_da || 0);
                  const tiLe = toiDa > 0
                    ? Math.min(100, Math.round((daDangKy / toiDa) * 100))
                    : 0;

                  return (
                    <tr key={lop.ma_lop}>
                      <td className="mono">{lop.ma_lop}</td>
                      <td><strong>{lop.ten_mon}</strong></td>
                      <td>
                        <strong>{daDangKy}/{toiDa || "—"}</strong>
                      </td>
                      <td>
                        <div className="admin-overview-capacity-cell">
                          <div className="admin-overview-progress">
                            <span style={{ width: `${tiLe}%` }} />
                          </div>
                          <span>{tiLe}%</span>
                        </div>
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
