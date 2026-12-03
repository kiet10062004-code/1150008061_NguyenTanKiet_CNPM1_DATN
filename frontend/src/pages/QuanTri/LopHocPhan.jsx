import { useEffect, useMemo, useState } from "react";
import QuanTriTable from "../../components/QuanTriTable";
import { quanTriApi, saoChepLopHocPhan } from "../../api/academicApi";

const THU_LABEL = { 2: "Thứ 2", 3: "Thứ 3", 4: "Thứ 4", 5: "Thứ 5", 6: "Thứ 6", 7: "Thứ 7", 8: "Chủ nhật" };
function laHocKyConDungDuoc(hk) {
  if (!hk || hk.da_xu_ly_dong) return false;
  if (hk.gio_dong_dang_ky && new Date(hk.gio_dong_dang_ky).getTime() <= Date.now()) return false;
  return true;
}

export default function QuanTriLopHocPhan() {
  const [danhSachHocKy, setDanhSachHocKy] = useState([]);
  const [hocKyLoc, setHocKyLoc] = useState("");
  const [lopNguon, setLopNguon] = useState(null);
  const [maLopMoi, setMaLopMoi] = useState("");
  const [hocKyMoi, setHocKyMoi] = useState("");
  const [dangSaoChep, setDangSaoChep] = useState(false);
  const [loiSaoChep, setLoiSaoChep] = useState("");
  const [thongBao, setThongBao] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    quanTriApi.layDanhSach("hocKy").then((ds) => {
      if (!alive) return;
      const list = Array.isArray(ds) ? ds : (ds?.results || []);
      setDanhSachHocKy(list);
      const active = list.find((hk) => hk.dang_mo_dang_ky) || list.find(laHocKyConDungDuoc);
      if (active) setHocKyLoc(String(active.id));
    }).catch(() => { if (alive) setDanhSachHocKy([]); });
    return () => { alive = false; };
  }, []);

  const queryParams = useMemo(() => hocKyLoc ? { hoc_ky: hocKyLoc } : {}, [hocKyLoc]);
  const hocKyDichHopLe = danhSachHocKy.filter((hk) => laHocKyConDungDuoc(hk) && String(hk.id) !== String(lopNguon?.hoc_ky));

  function moSaoChep(lop) {
    setLoiSaoChep("");
    setThongBao("");
    setLopNguon(lop);
    const target = danhSachHocKy.find((hk) => laHocKyConDungDuoc(hk) && String(hk.id) !== String(lop.hoc_ky));
    setHocKyMoi(target ? String(target.id) : "");
    setMaLopMoi(`${String(lop.ma_lop || "LOP").slice(0, 23)}-M${target?.id || "NEW"}`.slice(0, 30));
  }

  async function xacNhanSaoChep(e) {
    e.preventDefault();
    if (!lopNguon) return;
    setDangSaoChep(true);
    setLoiSaoChep("");
    try {
      const lopMoi = await saoChepLopHocPhan(lopNguon.id, { ma_lop: maLopMoi.trim(), hoc_ky: Number(hocKyMoi) });
      setThongBao(`Đã tạo lớp ${lopMoi.ma_lop} trong ${lopMoi.hoc_ky_hien_thi}`);
      setHocKyLoc(String(lopMoi.hoc_ky));
      setReloadKey((n) => n + 1);
      setLopNguon(null);
    } catch (err) {
      setLoiSaoChep(err.message || "Không sao chép được lớp.");
    } finally {
      setDangSaoChep(false);
    }
  }

  const toolbarExtra = <label className="field-inline-label">Lọc học kỳ
    <select value={hocKyLoc} onChange={(e) => setHocKyLoc(e.target.value)} aria-label="Lọc lớp theo học kỳ">
      <option value="">Tất cả học kỳ</option>
      {danhSachHocKy.map((hk) => <option key={hk.id} value={hk.id}>{hk.ten_hien_thi || `${hk.loai} - ${hk.nam_hoc}`}</option>)}
    </select>
  </label>;

  return <>
    {thongBao && <div className="alert success" role="status" style={{ marginBottom: 12 }}>{thongBao}</div>}
    <QuanTriTable
      loai="lopHocPhan"
      tieuDe="Lớp học phần"
      queryParams={queryParams}
      toolbarExtra={toolbarExtra}
      reloadKey={reloadKey}
      disableEditRow={(row) => Boolean(row.hoc_ky_da_chot)}
      rowActions={[{ label: "Sao chép", onClick: moSaoChep }]}
      columns={[
        { key: "ma_lop", label: "Mã lớp", mono: true },
        { key: "hoc_ky_hien_thi", label: "Học kỳ" },
        { key: "ten_mon", label: "Môn học" },
        { key: "thu", label: "Thứ", render: (b) => THU_LABEL[b.thu] || "—" },
        { key: "ca_hien_thi", label: "Ca học" },
        { key: "si_so", label: "Sĩ số", render: (b) => `${b.si_so_da_dang_ky}/${b.si_so_toi_da}` },
        { key: "trang_thai_hien_thi", label: "Trạng thái", render: (b) => <span className={`status-pill ${b.trang_thai_hien_thi === "Đang mở" ? "status-open" : b.trang_thai_hien_thi === "Đã hủy" ? "status-cancelled" : b.trang_thai_hien_thi === "Đã đầy" ? "status-full" : "status-closed"}`}>{b.trang_thai_hien_thi || (b.da_huy ? "Đã hủy" : "Chưa rõ")}</span> },
      ]}
      fields={[
        { name: "ma_lop", label: "Mã lớp", required: true },
        { name: "hoc_ky", label: "Học kỳ", remoteLoai: "hocKy", remoteLabelKey: "ten_hien_thi", required: true },
        { name: "mon_hoc", label: "Môn học", remoteLoai: "monHoc", remoteLabelKey: "ten_mon", required: true },
        { name: "giang_vien", label: "Giảng viên", remoteLoai: "giangVien", remoteLabelKey: "ho_ten" },
        { name: "phong_hoc", label: "Phòng học", remoteLoai: "phongHoc", remoteLabelKey: "ma_phong" },
        { name: "thu", label: "Thứ", type: "select", required: true, options: [
          { value: 2, label: "Thứ 2" }, { value: 3, label: "Thứ 3" }, { value: 4, label: "Thứ 4" },
          { value: 5, label: "Thứ 5" }, { value: 6, label: "Thứ 6" }, { value: 7, label: "Thứ 7" }, { value: 8, label: "Chủ nhật" },
        ] },
        { name: "ca", label: "Ca học", type: "select", required: true, options: [
          { value: 1, label: "Ca 1 (07:00 - 09:15)" }, { value: 2, label: "Ca 2 (09:30 - 11:45)" },
          { value: 3, label: "Ca 3 (13:00 - 15:15)" }, { value: 4, label: "Ca 4 (15:30 - 17:45)" },
        ] },
        { name: "si_so_toi_da", label: "Sĩ số tối đa", type: "number", required: true },
        { name: "si_so_toi_thieu", label: "Sĩ số tối thiểu (dưới mức này tự hủy khi đóng đăng ký)", type: "number", required: true },
      ]}
    />

    {lopNguon && <div className="modal-backdrop" onClick={() => !dangSaoChep && setLopNguon(null)}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="copy-class-title" onClick={(e) => e.stopPropagation()}>
        <h3 id="copy-class-title">Sao chép lớp sang học kỳ khác</h3>
        <p className="hint">Sao chép lịch, môn, giảng viên, phòng và sĩ số. Hệ thống tạo lớp mới; không sao chép đăng ký hay kết quả học tập.</p>
        <p><strong>Lớp nguồn:</strong> {lopNguon.ma_lop} · {lopNguon.ten_mon}</p>
        {loiSaoChep && <div className="alert" role="alert">{loiSaoChep}</div>}
        <form onSubmit={xacNhanSaoChep}>
          <div className="field"><label htmlFor="copy-class-code">Mã lớp mới</label><input id="copy-class-code" value={maLopMoi} onChange={(e) => setMaLopMoi(e.target.value)} maxLength={30} required /></div>
          <div className="field"><label htmlFor="copy-class-term">Học kỳ đích</label><select id="copy-class-term" value={hocKyMoi} onChange={(e) => setHocKyMoi(e.target.value)} required>
            <option value="">-- Chọn học kỳ chưa chốt --</option>
            {hocKyDichHopLe.map((hk) => <option key={hk.id} value={hk.id}>{hk.ten_hien_thi || `${hk.loai} - ${hk.nam_hoc}`}</option>)}
          </select></div>
          {!hocKyDichHopLe.length && <p className="hint">Chưa có học kỳ đích nào còn hợp lệ. Hãy tạo học kỳ mới trước.</p>}
          <div className="modal-actions"><button type="button" className="btn-secondary" onClick={() => setLopNguon(null)} disabled={dangSaoChep}>Đóng</button><button type="submit" className="btn-primary modal-save-button" disabled={dangSaoChep || !hocKyDichHopLe.length}>{dangSaoChep ? "Đang sao chép…" : "Tạo lớp mới"}</button></div>
        </form>
      </div>
    </div>}
  </>;
}
