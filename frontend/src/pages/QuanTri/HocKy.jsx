import QuanTriTable from "../../components/QuanTriTable";

const dinhDangGio = (v) => (v ? new Date(v).toLocaleString("vi-VN") : "—");

export default function QuanTriHocKy() {
  return (
    <QuanTriTable
      loai="hocKy"
      tieuDe="Học kỳ"
      columns={[
        { key: "ten_hien_thi", label: "Học kỳ" },
        { key: "ngay_hoc", label: "Thời gian học", render: (b) => (b.ngay_bat_dau && b.ngay_ket_thuc ? `${b.ngay_bat_dau} → ${b.ngay_ket_thuc}` : "—") },
        { key: "gio_mo_dang_ky", label: "Mở đăng ký", render: (b) => dinhDangGio(b.gio_mo_dang_ky) },
        { key: "gio_dong_dang_ky", label: "Đóng đăng ký", render: (b) => dinhDangGio(b.gio_dong_dang_ky) },
        {
          key: "dang_mo_dang_ky", label: "Trạng thái",
          render: (b) => (b.dang_mo_dang_ky ? "Đang mở đăng ký" : b.da_xu_ly_dong ? "Đã chốt" : "Chưa mở đăng ký"),
        },
        { key: "tin_chi_toi_da", label: "Giới hạn TC" },
      ]}
      fields={[
        {
          name: "loai", label: "Học kỳ", type: "select", required: true,
          options: [
            { value: 1, label: "Học kỳ 1" },
            { value: 2, label: "Học kỳ 2" },
            { value: 3, label: "Học kỳ Hè" },
          ],
        },
        { name: "nam_hoc", label: "Năm học (VD: 2026-2027)", required: true },
        { name: "ngay_bat_dau", label: "Ngày bắt đầu học kỳ", type: "date" },
        { name: "ngay_ket_thuc", label: "Ngày kết thúc học kỳ", type: "date" },
        { name: "gio_mo_dang_ky", label: "Thời gian mở đăng ký", type: "datetime-local", chanQuaKhu: true },
        { name: "gio_dong_dang_ky", label: "Thời gian đóng đăng ký ", type: "datetime-local", chanQuaKhu: true },
        { name: "tin_chi_toi_da", label: "Giới hạn tín chỉ tối đa/học kỳ", type: "number", required: true },
        {
          name: "dang_mo_dang_ky", label: "Trạng thái đăng ký", type: "select", required: true,
          options: [
            { value: "true", label: "Đang mở đăng ký" },
            { value: "false", label: "Chưa mở đăng ký" },
          ],
        },
        {
          name: "da_xu_ly_dong", label: "Đã chốt đăng ký? ", type: "select",
          options: [
            { value: "false", label: "Chưa chốt" },
            { value: "true", label: "Đã chốt" },
          ],
        },
                // {
          // name: "cho_phep_cai_thien", label: "Cho phép đăng ký học cải thiện", type: "select", required: true,
          // options: [
          //   { value: "true", label: "Cho phép" },
          //   { value: "false", label: "Không cho phép" },
          // ],
        // },
      ]}
    />
  );
}
