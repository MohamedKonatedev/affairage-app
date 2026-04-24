import { BASE_URL } from "../../constants/affairage";

const wpBase = process.env.EXPO_PUBLIC_WP_AUTH_BASE_URL ?? BASE_URL;

export const AUTH_CONFIG = {
  wpBaseUrl: wpBase.replace(/\/+$/, ""),
  loginEndpoint:
    process.env.EXPO_PUBLIC_WP_AUTH_LOGIN_ENDPOINT ?? "/wp-json/affairage/v1/auth/login",
  registerEndpoint:
    process.env.EXPO_PUBLIC_WP_AUTH_REGISTER_ENDPOINT ?? "/wp-json/affairage/v1/auth/register",
  meEndpoint:
    process.env.EXPO_PUBLIC_WP_AUTH_ME_ENDPOINT ?? "/wp-json/affairage/v1/auth/me",
  logoutEndpoint:
    process.env.EXPO_PUBLIC_WP_AUTH_LOGOUT_ENDPOINT ?? "/wp-json/affairage/v1/auth/logout",
  logoutAllEndpoint:
    process.env.EXPO_PUBLIC_WP_AUTH_LOGOUT_ALL_ENDPOINT ?? "/wp-json/affairage/v1/auth/logout-all",
  forgotPasswordEndpoint:
    process.env.EXPO_PUBLIC_WP_AUTH_FORGOT_PASSWORD_ENDPOINT ??
    "/wp-json/affairage/v1/auth/forgot-password",
  resendVerificationEndpoint:
    process.env.EXPO_PUBLIC_WP_AUTH_RESEND_VERIFICATION_ENDPOINT ??
    "/wp-json/affairage/v1/auth/resend-verification",
  verifyEmailEndpoint:
    process.env.EXPO_PUBLIC_WP_AUTH_VERIFY_EMAIL_ENDPOINT ??
    "/wp-json/affairage/v1/auth/verify-email",
  resetPasswordEndpoint:
    process.env.EXPO_PUBLIC_WP_AUTH_RESET_PASSWORD_ENDPOINT ??
    "/wp-json/affairage/v1/auth/reset-password",
  refreshEndpoint:
    process.env.EXPO_PUBLIC_WP_AUTH_REFRESH_ENDPOINT ?? "/wp-json/affairage/v1/auth/refresh",
} as const;

export function makeAuthUrl(path: string) {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${AUTH_CONFIG.wpBaseUrl}${normalized}`;
}

