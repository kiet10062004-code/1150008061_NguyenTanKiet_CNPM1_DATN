import { Outlet } from "react-router-dom";

export default function QuanTriTaiKhoanLayout() {
  return (
    <div className="admin-content">
      <Outlet />
    </div>
  );
}