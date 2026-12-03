import QuanTriTable from "../../components/QuanTriTable";

export default function QuanTriSinhVien() {
  return (
    <QuanTriTable
      loai="sinhVien"
      tieuDe="Sinh viên"
      columns={[
        { key: "mssv", label: "MSSV", mono: true },
        { key: "ho_ten", label: "Họ tên" },
        { key: "ten_dang_nhap", label: "Tên đăng nhập", mono: true },
        // { key: "da_co_tai_khoan", label: "Tài khoản", render: (b) => (b.da_co_tai_khoan ? "Đã có" : "Chưa có") },
      ]}
      fields={[
        { name: "mssv", label: "MSSV", required: true },
        { name: "ho_ten", label: "Họ tên", required: true },
        { name: "username", label: "Tên đăng nhập " },
        { name: "password", label: "Mật khẩu", type: "password" },
      ]}
    />
  );
}