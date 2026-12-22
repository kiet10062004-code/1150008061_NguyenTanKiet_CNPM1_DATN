import { useEffect, useRef, useState } from "react";
import { quanTriApi } from "../api/academicApi";

function dinhDangDatetimeLocal(value) {
  if (!value) return "";
  if (typeof value === "string" && !(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(value))) return value.slice(0, 16);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function gioDiaPhuongHienTai() {
  return dinhDangDatetimeLocal(new Date());
}



export default function QuanTriTable({
  loai,
  tieuDe,
  columns,
  fields,
  rowActions = [],
  queryParams = {},
  toolbarExtra = null,
  reloadKey = 0,
  disableEditRow = null,
  onAddClick = null,
  addButtonLabel = "+ Thêm mới",
}) {

  const [danhSach, setDanhSach] = useState([]);
  const [tongBanGhi, setTongBanGhi] = useState(0);
  const [tuyChonRemote, setTuyChonRemote] = useState({});
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState(null);
  const [dangMoModal, setDangMoModal] = useState(false);
  const [dangSua, setDangSua] = useState(null);
  const [formData, setFormData] = useState({});
  const [tuKhoa, setTuKhoa] = useState("");
  const [trang, setTrang] = useState(1);
  const [kichThuocTrang, setKichThuocTrang] = useState(25);
  const requestVersion = useRef(0);
  const queryKey = JSON.stringify(queryParams || {});

  async function taiDanhSach(page = trang, search = tuKhoa, pageSize = kichThuocTrang) {
    const version = ++requestVersion.current;
    setDangTai(true);
    setLoi(null);
    try {
      const phanHoi = await quanTriApi.layDanhSach(loai, {
        paginate: "1", page: String(page), page_size: String(pageSize), search: search.trim(), ...JSON.parse(queryKey),
      });
      if (version !== requestVersion.current) return; 
      if (Array.isArray(phanHoi)) {
        setDanhSach(phanHoi);
        setTongBanGhi(phanHoi.length);
      } else {
        const ketQua = Array.isArray(phanHoi?.results) ? phanHoi.results : [];
        setDanhSach(ketQua);
        setTongBanGhi(Number(phanHoi?.count ?? ketQua.length));
        if (ketQua.length === 0 && page > 1 && Number(phanHoi?.count || 0) > 0) {
          setTrang(Math.max(1, page - 1));
        }
      }
    } catch (err) {
      if (version === requestVersion.current) setLoi(err.message || "Không tải được dữ liệu.");
    } finally {
      if (version === requestVersion.current) setDangTai(false);
    }
  }

  useEffect(() => {
    const loaiCanTai = [...new Set(fields.filter((f) => f.remoteLoai).map((f) => f.remoteLoai))];
    let dung = false;
    loaiCanTai.forEach((rl) => {
      quanTriApi.layDanhSach(rl)
        .then((ds) => { if (!dung) setTuyChonRemote((prev) => ({ ...prev, [rl]: Array.isArray(ds) ? ds : ds.results || [] })); })
        .catch((err) => { if (!dung) setLoi((cu) => cu || `Không tải được dữ liệu tham chiếu: ${err.message}`); });
    });
    return () => { dung = true; };
  }, [loai]);

  useEffect(() => setTrang(1), [tuKhoa, kichThuocTrang, loai, queryKey]);

  useEffect(() => {
    const timer = setTimeout(() => taiDanhSach(trang, tuKhoa, kichThuocTrang), tuKhoa ? 250 : 0);
    return () => clearTimeout(timer);
  }, [trang, tuKhoa, kichThuocTrang, loai, queryKey, reloadKey]);

  function moModalThem() {
    setLoi(null);
    setDangSua(null);
    setFormData({});
    setDangMoModal(true);
  }

  function moModalSua(banGhi) {
    setLoi(null);
    setDangSua(banGhi);
    const duLieuChinhSua = { ...banGhi };
    fields.forEach((f) => {
      if (f.type === "datetime-local" && duLieuChinhSua[f.name]) {
        const value = duLieuChinhSua[f.name];
        duLieuChinhSua[f.name] = dinhDangDatetimeLocal(value);
      }
    });
    setFormData(duLieuChinhSua);
    setDangMoModal(true);
  }

  async function xuLySubmit(e) {
    e.preventDefault();
    setLoi(null);
    try {
      if (dangSua) await quanTriApi.capNhat(loai, dangSua.id, formData);
      else await quanTriApi.tao(loai, formData);
      setDangMoModal(false);
      setTrang(1);
      await taiDanhSach(1, tuKhoa, kichThuocTrang);
    } catch (err) {
      setLoi(err.message);
    }
  }

  async function xuLyXoa(banGhi) {
    const nhanDang = banGhi.ma_lop || banGhi.ten_mon || banGhi.ho_ten || banGhi.ma_phong || banGhi.mssv || banGhi.ten_hien_thi || banGhi.id;
    if (!window.confirm(`Bạn có chắc muốn xóa "${nhanDang}"?`)) return;
    setLoi(null);
    try {
      await quanTriApi.xoa(loai, banGhi.id);
      setTrang(1);
      await taiDanhSach(1, tuKhoa, kichThuocTrang);
    } catch (err) {
      setLoi(err.message);
    }
  }

  const tongTrang = Math.max(1, Math.ceil(tongBanGhi / kichThuocTrang));
  const trangHieuLuc = Math.min(trang, tongTrang);
  const tu = tongBanGhi ? (trangHieuLuc - 1) * kichThuocTrang + 1 : 0;
  const den = Math.min(trangHieuLuc * kichThuocTrang, tongBanGhi);
  const cacDongHienThi = danhSach;


  return (
    <div className="crud-page">
      <div className="admin-toolbar crud-toolbar">
        <div><h1>{tieuDe}</h1></div>
        <div className="crud-toolbar-actions">
          {/* <button type="button" className="btn-secondary" onClick={() => taiDanhSach()} disabled={dangTai}>↻ Làm mới</button> */}
        <button
          type="button"
          className="btn-primary crud-add-button"
          onClick={onAddClick || moModalThem}
        >
          {addButtonLabel}
        </button>       
          </div>
      </div>

      {loi && <div className="alert" role="alert" style={{ marginBottom: 14 }}>{loi}</div>}

      <section className="panel crud-panel">
        <div className="crud-table-toolbar">
          <div className="search-field crud-search-field">
            <span aria-hidden="true">⌕</span>
            <input aria-label={`Tìm kiếm ${tieuDe.toLowerCase()}`} placeholder={`Tìm ${tieuDe.toLowerCase()}…`} value={tuKhoa} onChange={(e) => setTuKhoa(e.target.value)} />
            {tuKhoa && <button type="button" className="clear-search" onClick={() => setTuKhoa("")} aria-label="Xóa từ khóa">×</button>}
          </div>
          {toolbarExtra && <div className="crud-toolbar-extra">{toolbarExtra}</div>}
          <div className="crud-table-meta">{tongBanGhi.toLocaleString("vi-VN")} bản ghi{tuKhoa ? " phù hợp" : ""}</div>
        </div>

        {dangTai ? (
          <div className="tt-empty-state">Đang tải dữ liệu…</div>
        ) : (
          <div className="table-scroll-region">
            <table className="data-table">
              <thead><tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}<th className="actions-heading">Thao tác</th></tr></thead>
              <tbody>
                {cacDongHienThi.map((banGhi) => {
                  const editDisabled = disableEditRow ? Boolean(disableEditRow(banGhi)) : false;
                  return <tr key={banGhi.id}>
                    {columns.map((c) => <td key={c.key} className={c.mono ? "mono" : ""}>{c.render ? c.render(banGhi) : (banGhi[c.key] ?? "—")}</td>)}
                    <td><div className="row-actions">{rowActions.map((action) => <button key={action.label} type="button" className={action.className || "icon-btn"} disabled={action.disabled ? action.disabled(banGhi) : false} onClick={() => action.onClick(banGhi)}>{action.label}</button>)}<button type="button" className="icon-btn" disabled={editDisabled} title={editDisabled ? "Học kỳ đã chốt; hãy sao chép sang học kỳ mới." : undefined} onClick={() => moModalSua(banGhi)}>Sửa</button><button type="button" className="icon-btn danger" onClick={() => xuLyXoa(banGhi)}>Xóa</button></div></td>
                  </tr>;
                })}
                {cacDongHienThi.length === 0 && <tr><td colSpan={columns.length + 1} className="table-empty-cell">{tuKhoa ? "Không tìm thấy kết quả phù hợp. Hãy thử từ khóa khác." : "Chưa có dữ liệu."}</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {!dangTai && <div className="table-pagination">
          <span>Hiển thị <strong>{tu}–{den}</strong> trong <strong>{tongBanGhi}</strong></span>
          <div className="pagination-controls">
            <label>Hàng/trang
              <select value={kichThuocTrang} onChange={(e) => setKichThuocTrang(Number(e.target.value))}>
                {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <button type="button" className="pagination-button" disabled={trangHieuLuc <= 1} onClick={() => setTrang(1)} aria-label="Trang đầu">«</button>
            <button type="button" className="pagination-button" disabled={trangHieuLuc <= 1} onClick={() => setTrang((p) => Math.max(1, p - 1))}>Trước</button>
            <span className="pagination-page">{trangHieuLuc} / {tongTrang}</span>
            <button type="button" className="pagination-button" disabled={trangHieuLuc >= tongTrang} onClick={() => setTrang((p) => Math.min(tongTrang, p + 1))}>Sau</button>
            <button type="button" className="pagination-button" disabled={trangHieuLuc >= tongTrang} onClick={() => setTrang(tongTrang)} aria-label="Trang cuối">»</button>
          </div>
        </div>}
      </section>

      {dangMoModal && (
        <div className="modal-backdrop" onClick={() => setDangMoModal(false)}>
          <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="crud-modal-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="crud-modal-title">{dangSua ? `Chỉnh sửa ${tieuDe.toLowerCase()}` : `Thêm ${tieuDe.toLowerCase()} mới`}</h3>
            <form onSubmit={xuLySubmit}>
              {fields.map((f) => <div className="field" key={f.name}>
                <label htmlFor={`crud-${f.name}`}>{f.label}</label>
                {f.type === "select" || f.remoteLoai ? (
                  <select id={`crud-${f.name}`} value={formData[f.name] ?? ""} onChange={(e) => setFormData({ ...formData, [f.name]: e.target.value })} required={f.required}>
                    <option value="">-- Chọn --</option>
                    {(f.remoteLoai ? tuyChonRemote[f.remoteLoai] || [] : f.options || []).map((opt) => <option key={opt.id ?? opt.value} value={opt.id ?? opt.value}>{f.remoteLoai ? `${f.remoteCodeKey && opt[f.remoteCodeKey] ? `${opt[f.remoteCodeKey]} — ` : ""}${opt[f.remoteLabelKey]}` : opt.label}</option>)}
                  </select>
                ) : (
                  <input id={`crud-${f.name}`} type={f.type || "text"} value={formData[f.name] ?? ""} onChange={(e) => setFormData({ ...formData, [f.name]: e.target.value })} required={f.required} min={f.chanQuaKhu && !dangSua ? gioDiaPhuongHienTai() : undefined} />
                )}
              </div>)}
              <div className="modal-actions"><button type="button" className="btn-secondary" onClick={() => setDangMoModal(false)}>Hủy</button><button type="submit" className="btn-primary modal-save-button">Lưu thay đổi</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
