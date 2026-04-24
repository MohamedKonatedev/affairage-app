import type { AuthGateway, AuthSession, LoginPayload, RegisterPayload } from "./contracts";
import { LocalDevAuthGateway } from "./gateways/local-dev-gateway";
import { WordPressJwtAuthGateway } from "./gateways/wordpress-jwt-gateway";
import { readStoredSession, writeStoredSession } from "./storage/secure-session";

export type AuthMode = "local-dev" | "wordpress-jwt";

const AUTH_MODE: AuthMode =
  (process.env.EXPO_PUBLIC_AUTH_MODE as AuthMode | undefined) ?? "wordpress-jwt";

function createGateway(): AuthGateway {
  switch (AUTH_MODE) {
    case "wordpress-jwt":
      return new WordPressJwtAuthGateway();
    case "local-dev":
    default:
      return new LocalDevAuthGateway();
  }
}

export class AuthService {
  private gateway: AuthGateway;

  constructor(gateway: AuthGateway = createGateway()) {
    this.gateway = gateway;
  }

  get mode(): AuthMode {
    return AUTH_MODE;
  }

  async hydrateSession(): Promise<AuthSession | null> {
    const session = await readStoredSession();
    if (!session) return null;
    if (!session.accessToken) return null;
    if (session.expiresAt > Date.now() + 60 * 1000) return session;
    if (!session.refreshToken) return null;
    try {
      const refreshed = await this.gateway.refresh(session.refreshToken);
      await writeStoredSession(refreshed);
      return refreshed;
    } catch {
      await writeStoredSession(null);
      return null;
    }
  }

  async reloadCurrentUser(session: AuthSession): Promise<AuthSession> {
    const user = await this.gateway.getCurrentUser(session.accessToken);
    const next = { ...session, user };
    await writeStoredSession(next);
    return next;
  }

  async forgotPassword(email: string): Promise<void> {
    await this.gateway.forgotPassword(email);
  }

  async resendVerification(email: string): Promise<void> {
    await this.gateway.resendVerification(email);
  }

  async verifyEmail(uid: string, token: string): Promise<void> {
    await this.gateway.verifyEmail(uid, token);
  }

  async resetPassword(login: string, key: string, newPassword: string): Promise<void> {
    await this.gateway.resetPassword(login, key, newPassword);
  }

  async login(payload: LoginPayload): Promise<AuthSession> {
    const session = await this.gateway.login(payload);
    await writeStoredSession(session);
    return session;
  }

  async register(payload: RegisterPayload): Promise<AuthSession> {
    const session = await this.gateway.register(payload);
    await writeStoredSession(session);
    return session;
  }

  async logout(accessToken?: string): Promise<void> {
    if (accessToken) {
      try {
        await this.gateway.logout(accessToken);
      } catch {
        // keep app stable even if backend logout fails
      }
    }
    await writeStoredSession(null);
  }

  async logoutAll(accessToken?: string): Promise<void> {
    if (accessToken) {
      try {
        await this.gateway.logoutAll(accessToken);
      } catch {
        // keep app stable
      }
    }
    await writeStoredSession(null);
  }
}

export const authService = new AuthService();

