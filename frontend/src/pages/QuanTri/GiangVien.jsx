import QuanTriTable from "../../components/QuanTriTable";

export default function QuanTriGiangVien() {
  return (
    <QuanTriTable
      loai="giangVien"
      tieuDe="Giảng viên"
      columns={[
        { key: "ma_gv", label: "Mã giảng viên", mono: true },
        { key: "ho_ten", label: "Họ tên" },
        { key: "ten_dang_nhap", label: "Tên đăng nhập", mono: true },
        // { key: "da_co_tai_khoan", label: "Tài khoản", render: (b) => (b.da_co_tai_khoan ? "Đã có" : "Chưa có") },
      ]}
      fields={[
        { name: "ma_gv", label: "Mã giảng viên", required: true },
        { name: "ho_ten", label: "Họ tên", required: true },
        { name: "username", label: "Tên đăng nhập (bỏ trống nếu không đổi)" },
        { name: "password", label: "Mật khẩu (bỏ trống nếu không đổi)", type: "password" },
      ]}
    />
  );
}