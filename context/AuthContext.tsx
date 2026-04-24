import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { clearAccountProfileStorage } from "@/lib/account-profile-cache";
import { authService } from "@/services/auth/auth-service";
import type { AuthSession } from "@/services/auth/contracts";
import {
  syncPushDeviceWithPreferences,
  unregisterPushDevice,
} from "@/services/domain/push";

export type AuthUser = {
  id: string;
  email: string;
  displayName: string;
};

type AuthResult = { ok: true } | { ok: false; error: string };

type AuthContextValue = {
  user: AuthUser | null;
  accessToken: string | null;
  hydrated: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  register: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<AuthResult>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  forgotPassword: (email: string) => Promise<AuthResult>;
  resendVerification: (email: string) => Promise<AuthResult>;
  authMode: string;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const fallback: AuthContextValue = {
  user: null,
  accessToken: null,
  hydrated: true,
  login: async () => ({ ok: false, error: "unavailable" }),
  register: async () => ({ ok: false, error: "unavailable" }),
  logout: async () => {},
  logoutAll: async () => {},
  forgotPassword: async () => ({ ok: false, error: "unavailable" }),
  resendVerification: async () => ({ ok: false, error: "unavailable" }),
  authMode: "unavailable",
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const restored = await authService.hydrateSession();
        if (cancelled) return;
        if (restored?.user?.email) {
          try {
            const reloaded = await authService.reloadCurrentUser(restored);
            setSession(reloaded);
            setUser(reloaded.user);
          } catch {
            setSession(restored);
            setUser(restored.user);
          }
        }
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      try {
        const nextSession = await authService.login({ email, password });
        setSession(nextSession);
        setUser(nextSession.user);
        void syncPushDeviceWithPreferences(nextSession.accessToken, {
          requestPermission: false,
        });
        return { ok: true };
      } catch (e) {
        const code = e instanceof Error ? e.message : "unknown";
        if (code === "missing" || code === "invalid" || code === "email_not_verified") {
          return { ok: false, error: code };
        }
        return { ok: false, error: "unavailable" };
      }
    },
    []
  );

  const register = useCallback(
    async (
      email: string,
      password: string,
      displayName: string
    ): Promise<AuthResult> => {
      try {
        const nextSession = await authService.register({
          email,
          password,
          displayName,
        });
        setSession(nextSession);
        setUser(nextSession.user);
        void syncPushDeviceWithPreferences(nextSession.accessToken, {
          requestPermission: false,
        });
        return { ok: true };
      } catch (e) {
        const code = e instanceof Error ? e.message : "unknown";
        if (
          code === "missing" ||
          code === "exists" ||
          code === "shortPassword" ||
          code === "register_not_available" ||
          code === "verification_required"
        ) {
          return { ok: false, error: code };
        }
        return { ok: false, error: "unavailable" };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    const token = session?.accessToken;
    setUser(null);
    setSession(null);
    await clearAccountProfileStorage();
    if (token) {
      void unregisterPushDevice(token);
    }
    await authService.logout(token);
  }, [session?.accessToken]);

  const logoutAll = useCallback(async () => {
    const token = session?.accessToken;
    setUser(null);
    setSession(null);
    await clearAccountProfileStorage();
    if (token) {
      void unregisterPushDevice(token);
    }
    await authService.logoutAll(token);
  }, [session?.accessToken]);

  useEffect(() => {
    if (!session?.accessToken || !user) return;
    void syncPushDeviceWithPreferences(session.accessToken, {
      requestPermission: false,
    });
  }, [session?.accessToken, user?.id]);

  const forgotPassword = useCallback(async (email: string): Promise<AuthResult> => {
    try {
      await authService.forgotPassword(email);
      return { ok: true };
    } catch (e) {
      const code = e instanceof Error ? e.message : "unknown";
      if (code === "missing") return { ok: false, error: "missing" };
      if (code === "forgot_password_not_available") {
        return { ok: false, error: "forgot_not_available" };
      }
      return { ok: false, error: "unavailable" };
    }
  }, []);

  const resendVerification = useCallback(async (email: string): Promise<AuthResult> => {
    try {
      await authService.resendVerification(email);
      return { ok: true };
    } catch (e) {
      const code = e instanceof Error ? e.message : "unknown";
      if (code === "missing") return { ok: false, error: "missing" };
      return { ok: false, error: "unavailable" };
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      hydrated,
      accessToken: session?.accessToken ?? null,
      login,
      register,
      logout,
      logoutAll,
      forgotPassword,
      resendVerification,
      authMode: authService.mode,
    }),
    [user, session?.accessToken, hydrated, login, register, logout, logoutAll, forgotPassword, resendVerification]
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext) ?? fallback;
}
