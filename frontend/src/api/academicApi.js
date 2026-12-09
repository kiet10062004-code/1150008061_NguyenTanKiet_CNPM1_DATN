import { apiClient } from "./client";

export function layDanhSachMonHoc() {
  return apiClient("/academic/mon-hoc/");
}

export function timToHopThoiKhoaBieuToiUu(maMonList, oKhongMuon = [], uuTienBuoi = null) {
  return apiClient("/scheduler/goi-y/", {
    method: "POST",
    body: JSON.stringify({
      ma_mon_list: maMonList,
      o_khong_muon: oKhongMuon,
      uu_tien_buoi: uuTienBuoi || null,
    }),
  });
}

export function dangKyLopHocPhan(lopHocPhanId) {
  return apiClient("/academic/dang-ky/", {
    method: "POST",
    body: JSON.stringify({ lop_hoc_phan: lopHocPhanId }),
  });
}

export function dangKyHangLoat(danhSachIdLop) {
  return apiClient("/academic/dang-ky/hang-loat/", {
    method: "POST",
    body: JSON.stringify({ lop_hoc_phan_ids: danhSachIdLop }),
  });
}

export function layThongTinCaNhan() {
  return apiClient("/academic/me/");
}

export function layDanhSachHocKy() {
  return apiClient("/academic/hoc-ky/");
}

export function layThoiKhoaBieuCuaToi(hocKyId) {
  const query = hocKyId ? `?hoc_ky=${hocKyId}` : "";
  return apiClient(`/academic/dang-ky/${query}`);
}

export function huyDangKy(dangKyId) {
  return apiClient(`/academic/dang-ky/${dangKyId}/`, { method: "DELETE" });
}

export function layPhuongAnThoiKhoaBieu() {
  return apiClient("/academic/phuong-an-tkb/");
}

export function luuPhuongAnThoiKhoaBieu(tenPhuongAn, lopHocPhanIds) {
  return apiClient("/academic/phuong-an-tkb/", {
    method: "POST",
    body: JSON.stringify({ ten_phuong_an: tenPhuongAn, lop_hoc_phan_ids: lopHocPhanIds }),
  });
}

export function xoaPhuongAnThoiKhoaBieu(id) {
  return apiClient(`/academic/phuong-an-tkb/${id}/`, { method: "DELETE" });
}

export function saoChepLopHocPhan(id, duLieu) {
  return apiClient(`/academic/quan-tri/lop-hoc-phan/${id}/sao-chep-sang-hoc-ky/`, {
    method: "POST",
    body: JSON.stringify(duLieu),
  });
}

export function layThongKeTongQuan() {
  return apiClient("/academic/quan-tri/thong-ke/");
}

export function layLichDayCuaToi(hocKyId) {
  const query = hocKyId ? `?hoc_ky=${encodeURIComponent(hocKyId)}` : "";
  return apiClient(`/academic/giang-vien/lich-day-cua-toi/${query}`);
}

export function layLopNhapDiem(hocKyId) {
  const query = hocKyId ? `?hoc_ky=${encodeURIComponent(hocKyId)}` : "";
  return apiClient(`/academic/giang-vien/lop-nhap-diem/${query}`);
}

export function layDanhSachSinhVienLopNhapDiem(lopId) {
  return apiClient(`/academic/giang-vien/lop-nhap-diem/${lopId}/`);
}

export function capNhatDiemDangKy(dangKyId, diemTongKet) {
  return apiClient(`/academic/giang-vien/dang-ky/${dangKyId}/diem/`, {
    method: "PATCH",
    body: JSON.stringify({ diem_tong_ket: diemTongKet }),
  });
}
export function capNhatDiemHangLoat(lopId, danhSach) {
  return apiClient(
    `/academic/giang-vien/lop-nhap-diem/${lopId}/diem-hang-loat/`,
    {
      method: "POST",
      body: JSON.stringify({
        danh_sach: danhSach,
      }),
    }
  );
}
export function layKetQuaDangKy(hocKyId, params = {}) {
  const queryParams = new URLSearchParams(params);
  if (hocKyId) queryParams.set("hoc_ky", String(hocKyId));
  const query = queryParams.toString();
  return apiClient(`/academic/quan-tri/ket-qua-dang-ky/${query ? `?${query}` : ""}`);
}

export function layThongKeKetQuaDangKy(hocKyId) {
  const query = hocKyId ? `?hoc_ky=${encodeURIComponent(hocKyId)}` : "";
  return apiClient(`/academic/quan-tri/ket-qua-dang-ky/thong-ke/${query}`);
}

const TAI_NGUYEN_QUAN_TRI = {
  monHoc: "mon-hoc",
  monTienQuyet: "mon-tien-quyet",
  lopHocPhan: "lop-hoc-phan",
  giangVien: "giang-vien",
  phongHoc: "phong-hoc",
  sinhVien: "sinh-vien",
  hocKy: "hoc-ky",
  canBoDaoTao: "can-bo-dao-tao",
  ketQuaDangKy: "ket-qua-dang-ky",
};

function duongDanQuanTri(loai, id) {
  const ten = TAI_NGUYEN_QUAN_TRI[loai];
  return id ? `/academic/quan-tri/${ten}/${id}/` : `/academic/quan-tri/${ten}/`;
}
export function doiMatKhau(matKhauCu, matKhauMoi) {
  return apiClient("/academic/doi-mat-khau/", {
    method: "POST",
    body: JSON.stringify({ mat_khau_cu: matKhauCu, mat_khau_moi: matKhauMoi }),
  });
}

export function layMonHocDaHoc(hocKyId) {
  const query = hocKyId ? `?hoc_ky=${encodeURIComponent(hocKyId)}` : "";
  return apiClient(`/academic/mon-hoc-da-hoc/${query}`);
}

export function taoSinhVienHangLoat(danhSach) {
  return apiClient("/academic/quan-tri/sinh-vien/hang-loat/", {
    method: "POST",
    body: JSON.stringify({
      sinh_vien: danhSach,
    }),
  });
}

export const quanTriApi = {
  layDanhSach: (loai, params = null) => {
    const query = params ? `?${new URLSearchParams(params).toString()}` : "";
    return apiClient(`${duongDanQuanTri(loai)}${query}`);
  },
  tao: (loai, duLieu) =>
    apiClient(duongDanQuanTri(loai), { method: "POST", body: JSON.stringify(duLieu) }),
  capNhat: (loai, id, duLieu) =>
    apiClient(duongDanQuanTri(loai, id), { method: "PATCH", body: JSON.stringify(duLieu) }),
  xoa: (loai, id) => apiClient(duongDanQuanTri(loai, id), { method: "DELETE" }),
};

export function traCuuMonDaHoc(mssv) {
  return apiClient(`/academic/quan-tri/tra-cuu-mon-da-hoc/?mssv=${encodeURIComponent(mssv)}`);
}


export function taoLopHocPhanHangLoat(hocKyId, danhSach) {
  return apiClient("/academic/quan-tri/lop-hoc-phan/hang-loat/", {
    method: "POST",
    body: JSON.stringify({
      hoc_ky: hocKyId,
      lop_hoc_phan: danhSach,
    }),
  });
}
