<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Push_Controller
{
    private Token_Service $tokenService;
    private Session_Service $sessionService;
    private Push_Service $pushService;

    public function __construct(
        Token_Service $tokenService,
        Session_Service $sessionService,
        Push_Service $pushService
    ) {
        $this->tokenService = $tokenService;
        $this->sessionService = $sessionService;
        $this->pushService = $pushService;
    }

    public function auth_permission(\WP_REST_Request $request): bool
    {
        return (bool) $this->authenticated_context($request);
    }

    public function admin_permission(\WP_REST_Request $request): bool
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) return false;
        return user_can((int) $auth['user_id'], 'manage_options');
    }

    public function send_test(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }

        $payload = is_array($request->get_json_params()) ? $request->get_json_params() : [];
        $title = sanitize_text_field((string) ($payload['title'] ?? 'Notification test AFFAIRAGE'));
        $body = sanitize_text_field((string) ($payload['body'] ?? 'Votre systeme push est operationnel.'));
        $type = sanitize_text_field((string) ($payload['type'] ?? 'test'));
        $postId = (int) ($payload['postId'] ?? 0);
        $url = esc_url_raw((string) ($payload['url'] ?? ''));
        $imageUrl = esc_url_raw((string) ($payload['imageUrl'] ?? ''));

        $result = $this->pushService->send_test_to_user((int) $auth['user_id'], [
            'title' => $title,
            'body' => $body,
            'type' => $type,
            'postId' => $postId,
            'url' => $url,
            'imageUrl' => $imageUrl,
        ]);
        return Response::ok(['result' => $result], 200);
    }

    public function send_broadcast(\WP_REST_Request $request)
    {
        $payload = is_array($request->get_json_params()) ? $request->get_json_params() : [];
        $title = sanitize_text_field((string) ($payload['title'] ?? 'Alerte AFFAIRAGE'));
        $body = sanitize_text_field((string) ($payload['body'] ?? 'Nouveau contenu disponible.'));
        $type = sanitize_text_field((string) ($payload['type'] ?? 'breaking'));
        $postId = (int) ($payload['postId'] ?? 0);
        $url = esc_url_raw((string) ($payload['url'] ?? ''));
        $imageUrl = esc_url_raw((string) ($payload['imageUrl'] ?? ''));

        $result = $this->pushService->send_broadcast([
            'title' => $title,
            'body' => $body,
            'type' => $type,
            'postId' => $postId,
            'url' => $url,
            'imageUrl' => $imageUrl,
        ]);
        return Response::ok(['result' => $result], 200);
    }

    private function authenticated_context(\WP_REST_Request $request): ?array
    {
        $header = (string) $request->get_header('authorization');
        if (!$header || stripos($header, 'Bearer ') !== 0) {
            return null;
        }
        $token = trim(substr($header, 7));
        if ($token === '') {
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
}

