export type AuthSession = {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  user: {
    id: string;
    email: string;
    displayName: string;
  };
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterPayload = {
  email: string;
  password: string;
  displayName: string;
};

export interface AuthGateway {
  login(payload: LoginPayload): Promise<AuthSession>;
  register(payload: RegisterPayload): Promise<AuthSession>;
  getCurrentUser(accessToken: string): Promise<AuthSession["user"]>;
  refresh(refreshToken: string): Promise<AuthSession>;
  logout(accessToken: string): Promise<void>;
  logoutAll(accessToken: string): Promise<void>;
  forgotPassword(email: string): Promise<void>;
  resendVerification(email: string): Promise<void>;
  verifyEmail(uid: string, token: string): Promise<void>;
  resetPassword(login: string, key: string, newPassword: string): Promise<void>;
}

