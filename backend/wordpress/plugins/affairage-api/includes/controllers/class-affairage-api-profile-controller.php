<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Profile_Controller
{
    private Token_Service $tokenService;
    private Session_Service $sessionService;
    private Profile_Service $profileService;
    private User_Service $userService;

    public function __construct(
        Token_Service $tokenService,
        Session_Service $sessionService,
        Profile_Service $profileService,
        User_Service $userService
    ) {
        $this->tokenService = $tokenService;
        $this->sessionService = $sessionService;
        $this->profileService = $profileService;
        $this->userService = $userService;
    }

    public function auth_permission(\WP_REST_Request $request): bool
    {
        return (bool) $this->authenticated_context($request);
    }

    public function get_profile(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) return Response::error('unauthorized', 'Unauthorized.', 401);
        try {
            return Response::ok(['profile' => $this->profileService->get_profile((int) $auth['user_id'])], 200);
        } catch (\RuntimeException $e) {
            return Response::error('user_not_found', 'User not found.', 404);
        }
    }

    public function put_profile(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) return Response::error('unauthorized', 'Unauthorized.', 401);
        $payload = is_array($request->get_json_params()) ? $request->get_json_params() : [];
        try {
            $profile = $this->profileService->update_profile((int) $auth['user_id'], $payload);
            return Response::ok(['profile' => $profile], 200);
        } catch (\RuntimeException $e) {
            if ($e->getMessage() === 'invalid_payload') {
                return Response::error('invalid_payload', 'display_name or avatar_url is required.', 400);
            }
            return Response::error('profile_update_failed', 'Could not update profile.', 500);
        }
    }

    public function change_password(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) return Response::error('unauthorized', 'Unauthorized.', 401);
        $current = (string) $request->get_param('current_password');
        $next = (string) $request->get_param('new_password');
        if ($current === '' || $next === '') {
            return Response::error('invalid_payload', 'current_password and new_password required.', 400);
        }
        try {
            $this->profileService->change_password((int) $auth['user_id'], $current, $next);
            $this->userService->send_password_changed_notice((int) $auth['user_id']);
            return Response::ok(['ok' => true], 200);
        } catch (\RuntimeException $e) {
            if ($e->getMessage() === 'invalid_current_password') {
                return Response::error('invalid_current_password', 'Current password is invalid.', 401);
            }
            if ($e->getMessage() === 'short_password') {
                return Response::error('short_password', 'New password too short.', 400);
            }
            return Response::error('password_change_failed', 'Could not change password.', 500);
        }
    }

    public function upload_avatar(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) return Response::error('unauthorized', 'Unauthorized.', 401);
        $base64 = (string) $request->get_param('image_base64');
        $mimeType = (string) $request->get_param('mime_type');
        try {
            $profile = $this->profileService->upload_avatar_from_base64((int) $auth['user_id'], $base64, $mimeType);
            return Response::ok(['profile' => $profile], 200);
        } catch (\RuntimeException $e) {
            if ($e->getMessage() === 'invalid_payload' || $e->getMessage() === 'invalid_mime') {
                return Response::error('invalid_payload', 'Invalid image payload.', 400);
            }
            if ($e->getMessage() === 'payload_too_large') {
                return Response::error('payload_too_large', 'Image is too large.', 413);
            }
            return Response::error('upload_failed', 'Could not upload avatar.', 500);
        }
    }

    public function delete_account(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) return Response::error('unauthorized', 'Unauthorized.', 401);
        $currentPassword = (string) $request->get_param('current_password');
        if ($currentPassword === '') {
            return Response::error('invalid_payload', 'current_password required.', 400);
        }
        $user = get_user_by('id', (int) $auth['user_id']);
        if (!$user || !wp_check_password($currentPassword, $user->user_pass, $user->ID)) {
            return Response::error('invalid_current_password', 'Current password is invalid.', 401);
        }
        $this->sessionService->revoke_all_sessions_for_user((int) $auth['user_id']);
        $this->userService->delete_account((int) $auth['user_id']);
        return Response::ok(['ok' => true], 200);
    }

    private function authenticated_context(\WP_REST_Request $request): ?array
    {
        $header = (string) $request->get_header('authorization');
        if (!$header || stripos($header, 'Bearer ') !== 0) return null;
        $token = trim(substr($header, 7));
        if ($token === '') return null;
        try {
            $payload = $this->tokenService->decode_access_token($token);
            $userId = isset($payload['sub']) ? (int) $payload['sub'] : 0;
            $sessionId = isset($payload['sid']) ? (int) $payload['sid'] : 0;
            if ($userId <= 0 || $sessionId <= 0) return null;
            $session = $this->sessionService->find_active_session_by_id($sessionId, $userId);
            if (!$session) return null;
            return ['user_id' => $userId, 'session_id' => $sessionId];
        } catch (\RuntimeException $e) {
            return null;
        }
    }
}

