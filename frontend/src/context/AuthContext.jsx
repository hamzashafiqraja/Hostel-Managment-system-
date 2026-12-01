import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api, { TOKEN_KEY } from "../api/client";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const homeFor = (role) => ({ super_admin: "/admin", owner: "/owner", student: "/student", reception: "/reception" }[role] || "/");

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [hostelId, setHostelId] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY));
  const [favorites, setFavorites] = useState([]);

  const loadFavorites = useCallback(async () => {
    try {
      const { data } = await api.get("/favorites");
      setFavorites(data.ids.map(String));
    } catch { /* not critical */ }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data.user);
      setHostelId(data.hostelId || null);
      if (data.user.role === "student") loadFavorites();
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
    } finally { setLoading(false); }
  }, [loadFavorites]);

  useEffect(() => { if (localStorage.getItem(TOKEN_KEY)) refresh(); }, [refresh]);
  useEffect(() => {
    const h = () => { localStorage.removeItem(TOKEN_KEY); setUser(null); };
    window.addEventListener("mh:unauthorized", h);
    return () => window.removeEventListener("mh:unauthorized", h);
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem(TOKEN_KEY, data.token);
    await refresh();
    return data.user;
  };
  const register = async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    localStorage.setItem(TOKEN_KEY, data.token);
    await refresh();
    return data.user;
  };
  const logout = async () => {
    try { await api.post("/auth/logout"); } catch { /* token may already be invalid */ }
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setFavorites([]);
  };
  const toggleFavorite = async (id) => {
    const has = favorites.includes(String(id));
    if (has) await api.delete(`/favorites/${id}`);
    else await api.post(`/favorites/${id}`);
    setFavorites((f) => (has ? f.filter((x) => x !== String(id)) : [...f, String(id)]));
    return !has;
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(() => ({ user, hostelId, loading, login, register, logout, refresh, favorites, toggleFavorite }), [user, hostelId, loading, favorites, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
