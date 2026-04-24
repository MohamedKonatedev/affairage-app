<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Auth_Controller
{
    private Token_Service $tokenService;
    private User_Service $userService;
    private Session_Service $sessionService;
    private Device_Service $deviceService;
    private Mail_Service $mailService;

    public function __construct(Token_Service $tokenService, User_Service $userService, Session_Service $sessionService, Device_Service $deviceService, Mail_Service $mailService)
    {
        $this->tokenService = $tokenService;
        $this->userService = $userService;
        $this->sessionService = $sessionService;
        $this->deviceService = $deviceService;
        $this->mailService = $mailService;
    }

    public function register(\WP_REST_Request $request)
    {
        $email = trim((string) $request->get_param('email'));
        $password = (string) $request->get_param('password');
        $displayName = trim((string) $request->get_param('display_name'));

        if (!Validator::email($email) || !Validator::password($password) || $displayName === '') {
            return Response::error('invalid_payload', 'Invalid register payload.', 400);
        }

        try {
            $userId = $this->userService->register($email, $password, $displayName);
            $profile = $this->userService->profile($userId);
            return Response::ok([
                'verification_required' => true,
                'user' => $profile,
            ], 201);
        } catch (\RuntimeException $e) {
            if ($e->getMessage() === 'email_exists') {
                return Response::error('email_exists', 'Email already exists.', 409);
            }
            return Response::error('register_failed', 'Could not register user.', 500);
        }
    }

    public function login(\WP_REST_Request $request)
    {
        $email = trim((string) $request->get_param('email'));
        $password = (string) $request->get_param('password');

        if (!Validator::email($email) || $password === '') {
            return Response::error('invalid_payload', 'Invalid login payload.', 400);
        }

        try {
            $userId = $this->userService->authenticate($email, $password);
            $profile = $this->userService->profile($userId);
            $tokens = $this->build_tokens($userId, $request);
            return Response::ok([
                'access_token' => $tokens['access_token'],
                'refresh_token' => $tokens['refresh_token'],
                'expires_in' => Token_Service::ACCESS_TOKEN_TTL,
                'user' => $profile,
            ], 200);
        } catch (\RuntimeException $e) {
            if ($e->getMessage() === 'email_not_verified') {
                return Response::error('email_not_verified', 'Email not verified.', 403);
            }
            return Response::error('invalid_credentials', 'Invalid credentials.', 401);
        }
    }

    public function me(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }

        try {
            $profile = $this->userService->profile((int) $auth['user_id']);
            return Response::ok(['user' => $profile], 200);
        } catch (\RuntimeException $e) {
            return Response::error('user_not_found', 'User not found.', 404);
        }
    }

    public function logout(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $this->sessionService->revoke_session((int) $auth['session_id']);
        return Response::ok(['ok' => true], 200);
    }

    public function logout_all(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $this->sessionService->revoke_all_sessions_for_user((int) $auth['user_id']);
        $this->deviceService->unregister_all_for_user((int) $auth['user_id']);
        return Response::ok(['ok' => true], 200);
    }

    public function refresh(\WP_REST_Request $request)
    {
        $refreshToken = trim((string) $request->get_param('refresh_token'));
        if (!$refreshToken) {
            return Response::error('invalid_payload', 'Invalid refresh token.', 400);
        }

        $session = $this->sessionService->find_active_session_by_refresh_token($refreshToken);
        if (!$session) {
            return Response::error('invalid_session', 'Session invalid or expired.', 401);
        }

        $newRefresh = $this->tokenService->issue_refresh_token();
        $this->sessionService->rotate_refresh_token(
            (int) $session['id'],
            $newRefresh,
            Token_Service::REFRESH_TOKEN_TTL
        );
        $access = $this->tokenService->issue_access_token((int) $session['user_id'], (int) $session['id']);

        return Response::ok([
            'access_token' => $access,
            'refresh_token' => $newRefresh,
            'expires_in' => Token_Service::ACCESS_TOKEN_TTL,
        ], 200);
    }

    public function forgot_password(\WP_REST_Request $request)
    {
        $email = trim((string) $request->get_param('email'));
        if (!Validator::email($email)) {
            return Response::error('invalid_payload', 'Invalid email.', 400);
        }
        $this->userService->forgot_password($email);
        return Response::ok(['ok' => true], 200);
    }

    public function resend_verification(\WP_REST_Request $request)
    {
        $email = trim((string) $request->get_param('email'));
        if (!Validator::email($email)) {
            return Response::error('invalid_payload', 'Invalid email.', 400);
        }
        $this->userService->resend_verification($email);
        return Response::ok(['ok' => true], 200);
    }

    public function verify_email(\WP_REST_Request $request)
    {
        $userId = (int) $request->get_param('uid');
        $token = trim((string) $request->get_param('token'));
        $openApp = (string) $request->get_param('open_app') === '1';
        if ($openApp) {
            $appUrl = 'affairageapp://auth/verify-email?uid=' . rawurlencode((string) $userId) . '&token=' . rawurlencode($token);
            return new \WP_REST_Response(null, 302, ['Location' => $appUrl]);
        }
        if ($userId <= 0 || $token === '') {
            return Response::error('invalid_payload', 'Invalid verification payload.', 400);
        }
        $ok = $this->userService->verify_email($userId, $token);
        if (!$ok) {
            return Response::error('invalid_or_expired_token', 'Verification token invalid or expired.', 400);
        }
        return Response::ok(['ok' => true], 200);
    }

    public function open_reset_password(\WP_REST_Request $request)
    {
        $login = trim((string) $request->get_param('login'));
        $key = trim((string) $request->get_param('key'));
        if ($login === '' || $key === '') {
            return Response::error('invalid_payload', 'Invalid reset link payload.', 400);
        }
        $appUrl = 'affairageapp://auth/reset-password?login=' . rawurlencode($login) . '&key=' . rawurlencode($key);
        return new \WP_REST_Response(null, 302, ['Location' => $appUrl]);
    }

    public function reset_password(\WP_REST_Request $request)
    {
        $login = trim((string) $request->get_param('login'));
        $key = trim((string) $request->get_param('key'));
        $password = (string) $request->get_param('password');
        if ($login === '' || $key === '' || !Validator::password($password)) {
            return Response::error('invalid_payload', 'Invalid reset payload.', 400);
        }
        $ok = $this->userService->reset_password_with_key($login, $key, $password);
        if (!$ok) {
            return Response::error('invalid_or_expired_token', 'Reset token invalid or expired.', 400);
        }
        return Response::ok(['ok' => true], 200);
    }

    public function test_email(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $user = get_user_by('id', (int) $auth['user_id']);
        if (!$user || empty($user->user_email)) {
            return Response::error('user_not_found', 'User not found.', 404);
        }
        $html = $this->mailService->render_brand_template(
            'Test email AFFAIRAGE',
            'Cet email confirme que Brevo est connecté et opérationnel.'
        );
        $ok = $this->mailService->send_html((string) $user->user_email, '[AFFAIRAGE] Test email', $html, ['type' => 'test-email']);
        if (!$ok) {
            return Response::error('mail_send_failed', 'Mail send failed.', 500);
        }
        return Response::ok(['ok' => true], 200);
    }

    public function public_permission(): bool
    {
        return true;
    }

    public function auth_permission(\WP_REST_Request $request): bool
    {
        return (bool) $this->authenticated_context($request);
    }

    private function authenticated_context(\WP_REST_Request $request): ?array
    {
        $token = $this->bearer_token($request);
        if (!$token) {
            return null;
        }
        try {
            $payload = $this->tokenService->decode_access_token($token);
            $userId = isset($payload['sub']) ? (int) $payload['sub'] : 0;
            $sessionId = isset($payload['sid']) ? (int) $payload['sid'] : 0;
            if ($userId <= 0 || $sessionId <= 0) {
                return null;
            }
            $session = $this->sessionService->find_active_session_by_id($sessionId, $userId);
            if (!$session) {
                return null;
            }
            return ['user_id' => $userId, 'session_id' => $sessionId];
        } catch (\RuntimeException $e) {
            return null;
        }
    }

    private function build_tokens(int $userId, \WP_REST_Request $request): array
    {
        $deviceName = sanitize_text_field((string) $request->get_param('device_name'));
        $deviceType = sanitize_text_field((string) $request->get_param('device_type'));
        $userAgent = sanitize_text_field((string) $request->get_header('user-agent'));
        $ipAddress = sanitize_text_field((string) ($_SERVER['REMOTE_ADDR'] ?? ''));

        $refreshToken = $this->tokenService->issue_refresh_token();
        $session = $this->sessionService->create_session(
            $userId,
            $refreshToken,
            $deviceName,
            $deviceType,
            $userAgent,
            $ipAddress,
            Token_Service::REFRESH_TOKEN_TTL
        );
        $accessToken = $this->tokenService->issue_access_token($userId, (int) $session['id']);

        return [
            'access_token' => $accessToken,
            'refresh_token' => $refreshToken,
        ];
    }

    private function bearer_token(\WP_REST_Request $request): string
    {
        $header = (string) $request->get_header('authorization');
        if (!$header || stripos($header, 'Bearer ') !== 0) {
            return '';
        }
        return trim(substr($header, 7));
    }
}

