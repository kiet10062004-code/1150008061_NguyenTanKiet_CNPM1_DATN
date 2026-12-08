import { useEffect, useMemo, useState } from "react";
import { layDanhSachHocKy } from "../api/academicApi";

const TEN_LOAI = { 1: "Học kỳ 1", 2: "Học kỳ 2", 3: "Học kỳ Hè" };

export default function ChonHocKy({ onXem }) {
  const [danhSachHocKy, setDanhSachHocKy] = useState([]);
  const [loai, setLoai] = useState("");
  const [namHoc, setNamHoc] = useState("");
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState(null);

  useEffect(() => {
    let conHieuLuc = true;
    layDanhSachHocKy()
      .then((ds) => {
        if (!conHieuLuc) return;
        setDanhSachHocKy(ds);
        const macDinh = ds.find((hk) => hk.dang_mo_dang_ky) || ds[0];
        if (macDinh) {
          setLoai(String(macDinh.loai));
          setNamHoc(macDinh.nam_hoc);
          onXem(macDinh.id, macDinh.ten_hien_thi);
        }
      })
      .catch((err) => { if (conHieuLuc) setLoi(err.message || "Không tải được danh sách học kỳ."); })
      .finally(() => { if (conHieuLuc) setDangTai(false); });
    return () => { conHieuLuc = false; };
  }, []);

  const cacNamHoc = useMemo(() => [...new Set(danhSachHocKy.map((hk) => hk.nam_hoc))], [danhSachHocKy]);
  const hocKyTimThay = danhSachHocKy.find((hk) => String(hk.loai) === loai && hk.nam_hoc === namHoc);

  function xuLyXem() {
    if (!hocKyTimThay) return;
    setLoi(null);
    onXem(hocKyTimThay.id, hocKyTimThay.ten_hien_thi);
  }

  if (dangTai) return <div className="hocky-selector-loading">Đang tải danh sách học kỳ…</div>;
  if (!danhSachHocKy.length) return <div className="hocky-selector-loading">{loi || "Chưa có học kỳ nào trong hệ thống."}</div>;

  return (
    <div className="hocky-selector hocky-selector-enhanced">
      <div className="field" style={{ marginBottom: 0 }}>
        <label htmlFor="chon-hoc-ky">Học kỳ</label>
        <select id="chon-hoc-ky" value={loai} onChange={(e) => setLoai(e.target.value)}>
          {[1, 2, 3].map((l) => <option key={l} value={l}>{TEN_LOAI[l]}</option>)}
        </select>
      </div>
      <div className="field" style={{ marginBottom: 0 }}>
        <label htmlFor="chon-nam-hoc">Năm học</label>
        <select id="chon-nam-hoc" value={namHoc} onChange={(e) => setNamHoc(e.target.value)}>
          {cacNamHoc.map((nh) => <option key={nh} value={nh}>{nh}</option>)}
        </select>
      </div>
      <button className="btn-primary hocky-view-button" style={{ width: "auto" }} onClick={xuLyXem} disabled={!hocKyTimThay}>Xem dữ liệu</button>
      <div className="hocky-selector-caption">{hocKyTimThay ? <><strong>{hocKyTimThay.ten_hien_thi}</strong><span>{hocKyTimThay.dang_mo_dang_ky ? "Đang mở đăng ký" : hocKyTimThay.da_xu_ly_dong ? "Đã chốt học kỳ" : "Không mở đăng ký"}</span></> : <span>Không có học kỳ tương ứng với lựa chọn hiện tại.</span>}</div>
      {loi && <div className="hocky-selector-error" role="alert">{loi}</div>}
    </div>
  );
}
