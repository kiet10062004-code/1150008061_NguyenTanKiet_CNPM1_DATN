import { Outlet } from "react-router-dom";

export default function QuanTriLayout() {
  return (
    <div className="admin-content">
      <Outlet />
    </div>
  );
}