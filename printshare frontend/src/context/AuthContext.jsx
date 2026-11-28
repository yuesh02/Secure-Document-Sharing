
import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/axios";

const AuthContext = createContext(null);

// Read the role from the JWT payload
function getRoleFromToken(token) {
  try {
    const payload = token.split(".")[1];

    if (!payload) {
      throw new Error("Invalid token");
    }

    const base64 = payload
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const decoded = JSON.parse(atob(base64));

    const role = decoded.role;

    if (!["USER", "PRINT_SHOP", "ADMIN"].includes(role)) {
      throw new Error("Unsupported role in token");
    }

    return role;
  } catch {
    throw new Error("Could not read the role from the login token.");
  }
}

// Restore an existing session
function getSavedSession() {
  try {
    const savedSession = sessionStorage.getItem("securePrintSession");

    if (!savedSession) return null;

    const session = JSON.parse(savedSession);

    if (
      !session.token ||
      !session.expiresAt ||
      (!session.cookieSession && Date.now() >= session.expiresAt)
    ) {
      sessionStorage.removeItem("securePrintSession");
      return null;
    }

    const role = getRoleFromToken(session.token);

    return {
      token: session.token,
      role,
      cookieSession: session.cookieSession, expiresAt: session.expiresAt, email: session.email,
    };
  } catch {
    sessionStorage.removeItem("securePrintSession");
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(getSavedSession);

  useEffect(() => {
    const sync = () => setSession(getSavedSession());
    window.addEventListener("secure-print-session", sync);
    return () => window.removeEventListener("secure-print-session", sync);
  }, []);

  // REAL BACKEND LOGIN
  const login = async (email, password, code) => {
    const response = await api.post("/auth/login", {
      email,
      password, code,
    });

    const { token, expiresInSeconds } = response.data;

    if (
      !token ||
      !Number.isFinite(expiresInSeconds) ||
      expiresInSeconds <= 0
    ) {
      throw new Error("Invalid login response from server.");
    }

    const role = getRoleFromToken(token);

    const newSession = {
      token,
      role,
      email: email.trim(), cookieSession: true,
      expiresAt: Date.now() + expiresInSeconds * 1000,
    };

    sessionStorage.setItem(
      "securePrintSession",
      JSON.stringify(newSession)
    );

    setSession(newSession);

    return role;
  };

  // LOGOUT
  const logout = () => {
    const saved = getSavedSession();
    if (saved?.cookieSession) api.post("/auth/logout", {}, { headers: { "X-Session-Request": "1" } }).catch(() => {});
    sessionStorage.removeItem("securePrintSession");
    sessionStorage.removeItem("demoUser");
    setSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user: session
          ? { role: session.role, email: session.email }
          : null,
        token: session?.token || null,
        role: session?.role || null,
        login,
        logout,
        isAuthenticated: Boolean(session?.token),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be inside AuthProvider");
  }

  return context;
}
