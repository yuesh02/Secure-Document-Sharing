import { useEffect, useState } from "react";
import api from "./apiClient";
export const message = (e) =>
  e.response?.data?.message ||
  e.response?.data?.detail ||
  "Request failed. Check your connection and try again.";
export const date = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";
export function useData(url, interval = 0) {
  const [result, set] = useState({});
  const [tick, bump] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    let timer;
    async function load() {
      try {
        const { data } = await api.get(url, { signal: abort.signal });
        if (!abort.signal.aborted) set({ url, data, tick });
      } catch (e) {
        if (!abort.signal.aborted) set({ url, error: message(e), status: e.response?.status, tick });
      }
      if (interval && !abort.signal.aborted) timer = setTimeout(load, interval);
    }
    if (url) load();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [url, tick, interval]);
  return {
    ...(result.url === url ? result : {}),
    loading: result.url !== url || tick !== result.tick,
    reload: () => bump((n) => n + 1),
  };
}
