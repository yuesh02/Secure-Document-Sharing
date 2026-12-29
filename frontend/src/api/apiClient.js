import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL;
const api = axios.create({ baseURL, withCredentials: true });
const key = "securePrintSession";
let refreshing;

function read() {
  try { return JSON.parse(sessionStorage.getItem(key)); }
  catch { sessionStorage.removeItem(key); return null; }
}

async function renew(session) {
  try {
    const { data } = await axios.post(baseURL + "/auth/refresh", {}, { withCredentials: true, headers: { "X-Session-Request": "1" } });
    if (read()?.token !== session.token) throw new Error("Session changed");
    const next = { ...session, token: data.token, expiresAt: Date.now() + data.expiresInSeconds * 1000 };
    sessionStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event("secure-print-session"));
    return next;
  } catch (error) {
    if (error.response?.status === 401 && read()?.token === session.token) {
      sessionStorage.removeItem(key);
      window.dispatchEvent(new Event("secure-print-session"));
    }
    throw error;
  } finally { refreshing = undefined; }
}

api.interceptors.request.use(async config => {
  if (config.url.startsWith("/auth/") && config.url !== "/auth/sessions/revoke") return config;
  let session = read();
  if (session?.cookieSession && Date.now() + 15000 >= session.expiresAt) {
    refreshing ??= renew(session);
    session = await refreshing;
  }
  if (session?.token) config.headers.Authorization = "Bearer " + session.token;
  return config;
});
export default api;

