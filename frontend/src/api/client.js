import axios from "axios";

const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export const TOKEN_KEY = "mh_token";

const api = axios.create({ baseURL: `${BASE}/api`, timeout: 20000 });

api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});
api.interceptors.response.use((r) => r, (err) => {
  if (err.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) window.dispatchEvent(new Event("mh:unauthorized"));
  return Promise.reject(err);
});

export const errMsg = (e) =>
  e?.response?.data?.message || (e?.code === "ERR_NETWORK" ? "Cannot reach the server. Check that the API is running." : e?.message) || "Something went wrong.";

// Images may be absolute (Cloudinary), served by the API (/uploads) or bundled with the frontend (/demo).
export const imgUrl = (u) => (!u ? "/demo/hostel-1-exterior.svg" : u.startsWith("/uploads") ? `${BASE}${u}` : u);

// Opens an authenticated file (PDF receipt, private document) in a tab, or downloads it when a filename is given.
export async function openFile(path, filename) {
  const res = await api.get(path, { responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  if (filename) {
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
  } else window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default api;
