import { safeGetItem, safeSetItem } from "../../../lib/safe-async-storage";
import type {
  AuthGateway,
  AuthSession,
  LoginPayload,
  RegisterPayload,
} from "../contracts";

type StoredUser = {
  id: string;
  email: string;
  displayName: string;
  password: string;
};

const USERS_KEY = "@affairage/auth_users_local_dev";

async function readUsers(): Promise<StoredUser[]> {
  try {
    const raw = await safeGetItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
  } catch {
    return [];
  }
}

async function writeUsers(users: StoredUser[]) {
  await safeSetItem(USERS_KEY, JSON.stringify(users));
}

function makeSession(user: Omit<StoredUser, "password">): AuthSession {
  const now = Date.now();
  return {
    accessToken: `local-dev-token-${user.id}-${now}`,
    refreshToken: `local-dev-refresh-${user.id}-${now}`,
    expiresAt: now + 1000 * 60 * 60 * 24 * 7,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
    },
  };
}

export class LocalDevAuthGateway implements AuthGateway {
  async login(payload: LoginPayload): Promise<AuthSession> {
    const email = payload.email.trim().toLowerCase();
    const password = payload.password;
    if (!email || !password) throw new Error("missing");
    const users = await readUsers();
    const found = users.find((u) => u.email === email);
    if (!found || found.password !== password) throw new Error("invalid");
    return makeSession(found);
  }

  async register(payload: RegisterPayload): Promise<AuthSession> {
    const email = payload.email.trim().toLowerCase();
    const displayName = payload.displayName.trim();
    const password = payload.password;
    if (!email || !displayName || !password) throw new Error("missing");
    if (password.length < 6) throw new Error("shortPassword");
    const users = await readUsers();
    if (users.some((u) => u.email === email)) throw new Error("exists");
    const user: StoredUser = {
      id: `u_${Date.now()}`,
      email,
      displayName,
      password,
    };
    users.push(user);
    await writeUsers(users);
    return makeSession(user);
  }

  async refresh(refreshToken: string): Promise<AuthSession> {
    if (!refreshToken) throw new Error("invalid_refresh");
    throw new Error("refresh_not_supported_local_dev");
  }

  async logout(): Promise<void> {
    return;
  }

  async logoutAll(): Promise<void> {
    return;
  }

  async getCurrentUser(accessToken: string): Promise<AuthSession["user"]> {
    if (!accessToken) throw new Error("invalid");
    throw new Error("current_user_not_supported_local_dev");
  }

  async forgotPassword(email: string): Promise<void> {
    if (!email.trim()) throw new Error("missing");
  }

  async resendVerification(email: string): Promise<void> {
    if (!email.trim()) {
      throw new Error("missing");
    }
  }

  async verifyEmail(uid: string, token: string): Promise<void> {
    if (!uid.trim() || !token.trim()) {
      throw new Error("missing");
    }
  }

  async resetPassword(login: string, key: string, newPassword: string): Promise<void> {
    if (!login.trim() || !key.trim() || !newPassword.trim()) {
      throw new Error("missing");
    }
    if (newPassword.length < 6) {
      throw new Error("shortPassword");
    }
  }
}

