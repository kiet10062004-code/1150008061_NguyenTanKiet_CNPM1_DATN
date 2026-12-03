// Các hàm liên quan đến xác thực - đều dùng chung apiClient, không viết thẳng URL
import { apiClient } from "./client";

export async function dangNhap(username, password) {
  const data = await apiClient("/token/", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  localStorage.setItem("access_token", data.access);
  localStorage.setItem("refresh_token", data.refresh);
  return data;
}

export function dangXuat() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
}

export function daDangNhap() {
  return Boolean(localStorage.getItem("access_token"));
}
