import type {
  AuthGateway,
  AuthSession,
  LoginPayload,
  RegisterPayload,
} from "../contracts";
import { AUTH_CONFIG, makeAuthUrl } from "../config";

export class WordPressJwtAuthGateway implements AuthGateway {
  private mapSession(
    accessToken: string,
    refreshToken: string | undefined,
    user: AuthSession["user"],
    expiresInSeconds?: number
  ): AuthSession {
    const ttl = expiresInSeconds && expiresInSeconds > 0 ? expiresInSeconds : 60 * 15;
    const now = Date.now();
    return {
      accessToken,
      refreshToken,
      expiresAt: now + ttl * 1000,
      user,
    };
  }

  async login(payload: LoginPayload): Promise<AuthSession> {
    const email = payload.email.trim().toLowerCase();
    if (!email || !payload.password) throw new Error("missing");
    const res = await fetch(makeAuthUrl(AUTH_CONFIG.loginEndpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: email,
        email,
        password: payload.password,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.access_token) {
      if (data?.code === "email_not_verified" || res.status === 403) {
        throw new Error("email_not_verified");
      }
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        throw new Error("invalid");
      }
      throw new Error("auth_backend_unavailable");
    }
    const user = data?.user ? this.mapUser(data.user) : await this.getCurrentUser(String(data.access_token));
    return this.mapSession(
      String(data.access_token),
      data?.refresh_token ? String(data.refresh_token) : undefined,
      user,
      Number(data?.expires_in)
    );
  }

  async register(payload: RegisterPayload): Promise<AuthSession> {
    const email = payload.email.trim().toLowerCase();
    const displayName = payload.displayName.trim();
    if (!email || !displayName || !payload.password) throw new Error("missing");
    if (payload.password.length < 6) throw new Error("shortPassword");
    const res = await fetch(makeAuthUrl(AUTH_CONFIG.registerEndpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: payload.password,
        display_name: displayName,
        username: email,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 409) throw new Error("exists");
      if (res.status === 404 || res.status === 405) throw new Error("register_not_available");
      throw new Error("auth_backend_unavailable");
    }
    if (data?.verification_required) {
      throw new Error("verification_required");
    }
    if (data?.access_token) {
      const user = data?.user ? this.mapUser(data.user) : await this.getCurrentUser(String(data.access_token));
      return this.mapSession(
        String(data.access_token),
        data?.refresh_token ? String(data.refresh_token) : undefined,
        user,
        Number(data?.expires_in)
      );
    }
    return this.login({ email, password: payload.password });
  }

  async getCurrentUser(accessToken: string): Promise<AuthSession["user"]> {
    if (!accessToken) throw new Error("invalid");
    const res = await fetch(makeAuthUrl(AUTH_CONFIG.meEndpoint), {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    const data = await res.json().catch(() => null);
    const userPayload = data?.user ?? data;
    if (!res.ok || !userPayload?.id) {
      throw new Error("session_invalid");
    }
    return this.mapUser(userPayload);
  }

  async refresh(refreshToken: string): Promise<AuthSession> {
    if (!refreshToken) throw new Error("invalid_refresh");
    const res = await fetch(makeAuthUrl(AUTH_CONFIG.refreshEndpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.access_token) throw new Error("refresh_failed");
    const user = data?.user ? this.mapUser(data.user) : await this.getCurrentUser(String(data.access_token));
    return this.mapSession(
      String(data.access_token),
      String(data.refresh_token ?? refreshToken),
      user,
      Number(data?.expires_in)
    );
  }

  async logout(accessToken: string): Promise<void> {
    if (!accessToken) return;
    await fetch(makeAuthUrl(AUTH_CONFIG.logoutEndpoint), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
  }

  async logoutAll(accessToken: string): Promise<void> {
    if (!accessToken) return;
    await fetch(makeAuthUrl(AUTH_CONFIG.logoutAllEndpoint), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
  }

  async forgotPassword(email: string): Promise<void> {
    const e = email.trim().toLowerCase();
    if (!e) throw new Error("missing");
    const res = await fetch(makeAuthUrl(AUTH_CONFIG.forgotPasswordEndpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: e }),
    });
    if (!res.ok) {
      if (res.status === 404 || res.status === 405) throw new Error("forgot_password_not_available");
      throw new Error("auth_backend_unavailable");
    }
  }

  async resendVerification(email: string): Promise<void> {
    const e = email.trim().toLowerCase();
    if (!e) throw new Error("missing");
    const res = await fetch(makeAuthUrl(AUTH_CONFIG.resendVerificationEndpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: e }),
    });
    if (!res.ok) {
      throw new Error("auth_backend_unavailable");
    }
  }

  async verifyEmail(uid: string, token: string): Promise<void> {
    const userId = uid.trim();
    const verifyToken = token.trim();
    if (!userId || !verifyToken) throw new Error("missing");
    const url = `${makeAuthUrl(AUTH_CONFIG.verifyEmailEndpoint)}?uid=${encodeURIComponent(
      userId
    )}&token=${encodeURIComponent(verifyToken)}`;
    const res = await fetch(url, { method: "GET" });
    if (!res.ok) {
      if (res.status === 400) throw new Error("invalid_or_expired_token");
      throw new Error("auth_backend_unavailable");
    }
  }

  async resetPassword(login: string, key: string, newPassword: string): Promise<void> {
    const userLogin = login.trim();
    const resetKey = key.trim();
    if (!userLogin || !resetKey || !newPassword.trim()) throw new Error("missing");
    if (newPassword.length < 6) throw new Error("shortPassword");
    const res = await fetch(makeAuthUrl(AUTH_CONFIG.resetPasswordEndpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        login: userLogin,
        key: resetKey,
        password: newPassword,
      }),
    });
    if (!res.ok) {
      if (res.status === 400) throw new Error("invalid_or_expired_token");
      throw new Error("auth_backend_unavailable");
    }
  }

  private mapUser(data: any): AuthSession["user"] {
    return {
      id: String(data.id),
      email: String(data.email ?? ""),
      displayName: String(data.display_name ?? data.name ?? data.slug ?? "Utilisateur"),
    };
  }
}

