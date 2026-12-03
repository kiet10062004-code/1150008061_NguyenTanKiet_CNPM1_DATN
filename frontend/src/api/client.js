
const BASE_URL = import.meta.env.VITE_API_BASE_URL;

if (!BASE_URL) {
  console.error(
    "Chưa khai báo VITE_API_BASE_URL trong file .env. " +
    "Hãy copy .env.example thành .env và điền địa chỉ backend."
  );
}

/**
 * @param {string} endpoint 
 * @param {object} options 
 */
let dangLamMoiToken = null;

async function lamMoiToken() {
  const refresh = localStorage.getItem("refresh_token");
  if (!refresh) return false;

  if (!dangLamMoiToken) {
    dangLamMoiToken = fetch(`${BASE_URL}/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    })
      .then(async (res) => {
        if (!res.ok) return false;
        const data = await res.json();
        localStorage.setItem("access_token", data.access);
        if (data.refresh) localStorage.setItem("refresh_token", data.refresh);
        return true;
      })
      .catch(() => false)
      .finally(() => {
        dangLamMoiToken = null;
      });
  }
  return dangLamMoiToken;
}

function veTrangDangNhap() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  if (window.location.pathname !== "/login") window.location.href = "/login";
}

export async function apiClient(endpoint, options = {}, daThuLai = false) {
  const token = localStorage.getItem("access_token");

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (response.status === 401 && !endpoint.startsWith("/token/") && !daThuLai) {
    if (await lamMoiToken()) {
      return apiClient(endpoint, options, true);
    }
    veTrangDangNhap();
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    const thongDiepLoi =
      errorBody.detail ||
      (Array.isArray(errorBody) ? errorBody.join(", ") : null) ||
      (typeof errorBody === "object" ? Object.values(errorBody).flat().join(", ") : null) ||
      `Lỗi API: ${response.status}`;
    throw new Error(thongDiepLoi);
  }

  if (response.status === 204) return null; 
  return response.json();
}
