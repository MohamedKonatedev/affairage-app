<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class User_Data_Controller
{
    private Token_Service $tokenService;
    private Session_Service $sessionService;
    private Favorite_Service $favoriteService;
    private Preference_Service $preferenceService;
    private Device_Service $deviceService;
    private History_Service $historyService;
    private Newsletter_Service $newsletterService;

    public function __construct(
        Token_Service $tokenService,
        Session_Service $sessionService,
        Favorite_Service $favoriteService,
        Preference_Service $preferenceService,
        Device_Service $deviceService,
        History_Service $historyService,
        Newsletter_Service $newsletterService
    ) {
        $this->tokenService = $tokenService;
        $this->sessionService = $sessionService;
        $this->favoriteService = $favoriteService;
        $this->preferenceService = $preferenceService;
        $this->deviceService = $deviceService;
        $this->historyService = $historyService;
        $this->newsletterService = $newsletterService;
    }

    public function auth_permission(\WP_REST_Request $request): bool
    {
        return (bool) $this->authenticated_context($request);
    }

    public function list_favorites(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $items = $this->favoriteService->list_for_user((int) $auth['user_id']);
        return Response::ok(['items' => $items], 200);
    }

    public function add_favorite(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $articleId = trim((string) $request->get_param('article_id'));
        $sourceId = trim((string) $request->get_param('source_id'));
        if ($articleId === '' || $sourceId === '') {
            return Response::error('invalid_payload', 'article_id and source_id are required.', 400);
        }
        $this->favoriteService->add((int) $auth['user_id'], sanitize_text_field($articleId), sanitize_text_field($sourceId));
        return Response::ok(['ok' => true], 200);
    }

    public function delete_favorite(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $articleId = trim((string) $request->get_param('articleId'));
        $sourceId = trim((string) $request->get_param('source_id'));
        if ($articleId === '') {
            return Response::error('invalid_payload', 'articleId required.', 400);
        }
        $this->favoriteService->remove((int) $auth['user_id'], sanitize_text_field($articleId), $sourceId ? sanitize_text_field($sourceId) : null);
        return Response::ok(['ok' => true], 200);
    }

    public function get_preferences(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $preferences = $this->preferenceService->get_for_user((int) $auth['user_id']);
        return Response::ok(['preferences' => $preferences], 200);
    }

    public function put_preferences(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $payload = is_array($request->get_json_params()) ? $request->get_json_params() : [];
        $this->preferenceService->upsert_for_user((int) $auth['user_id'], $payload);
        $preferences = $this->preferenceService->get_for_user((int) $auth['user_id']);
        $user = get_user_by('id', (int) $auth['user_id']);
        if ($user && !empty($user->user_email)) {
            $this->newsletterService->sync_from_preferences((int) $auth['user_id'], (string) $user->user_email, $preferences);
        }
        return Response::ok(['preferences' => $preferences], 200);
    }

    public function list_history(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $items = $this->historyService->list_for_user((int) $auth['user_id'], 80);
        return Response::ok(['items' => $items], 200);
    }

    public function add_history(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $articleId = trim((string) $request->get_param('article_id'));
        $sourceId = trim((string) $request->get_param('source_id'));
        if ($articleId === '' || $sourceId === '') {
            return Response::error('invalid_payload', 'article_id and source_id are required.', 400);
        }
        $this->historyService->upsert_view((int) $auth['user_id'], sanitize_text_field($articleId), sanitize_text_field($sourceId));
        return Response::ok(['ok' => true], 200);
    }

    public function delete_history(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $articleId = trim((string) $request->get_param('articleId'));
        $sourceId = trim((string) $request->get_param('source_id'));
        if ($articleId === '' || $sourceId === '') {
            return Response::error('invalid_payload', 'articleId and source_id are required.', 400);
        }
        $this->historyService->delete_entry(
            (int) $auth['user_id'],
            sanitize_text_field($articleId),
            sanitize_text_field($sourceId)
        );
        return Response::ok(['ok' => true], 200);
    }

    public function register_device(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $pushToken = trim((string) $request->get_param('push_token'));
        if ($pushToken === '') {
            return Response::error('invalid_payload', 'push_token required.', 400);
        }
        $deviceType = sanitize_text_field((string) $request->get_param('device_type'));
        $deviceName = sanitize_text_field((string) $request->get_param('device_name'));
        $userAgent = sanitize_text_field((string) $request->get_header('user-agent'));
        $this->deviceService->upsert((int) $auth['user_id'], $pushToken, $deviceType, $deviceName, $userAgent);
        return Response::ok(['ok' => true], 200);
    }

    /**
     * Enregistrement push sans compte (user_id = 0). Même jeton migré vers un compte au login via /devices/register.
     */
    public function register_public_device(\WP_REST_Request $request)
    {
        $params = $request->get_json_params();
        if (!is_array($params)) {
            return Response::error('invalid_payload', 'JSON body required.', 400);
        }
        $pushToken = trim((string) ($params['push_token'] ?? ''));
        if ($pushToken === '' || strpos($pushToken, 'ExponentPushToken[') !== 0 || strlen($pushToken) > 255) {
            return Response::error('invalid_payload', 'Invalid push_token.', 400);
        }
        $deviceType = sanitize_text_field((string) ($params['device_type'] ?? ''));
        $deviceName = sanitize_text_field((string) ($params['device_name'] ?? ''));
        $userAgent = sanitize_text_field((string) $request->get_header('user-agent'));
        $this->deviceService->upsert(0, $pushToken, $deviceType, $deviceName, $userAgent);
        return Response::ok(['ok' => true], 200);
    }

    public function unregister_public_device(\WP_REST_Request $request)
    {
        $params = $request->get_json_params();
        if (!is_array($params)) {
            return Response::error('invalid_payload', 'JSON body required.', 400);
        }
        $pushToken = trim((string) ($params['push_token'] ?? ''));
        if ($pushToken === '' || strlen($pushToken) > 255) {
            return Response::error('invalid_payload', 'Invalid push_token.', 400);
        }
        $this->deviceService->unregister_guest_device($pushToken);
        return Response::ok(['ok' => true], 200);
    }

    public function unregister_device(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $pushToken = trim((string) $request->get_param('push_token'));
        if ($pushToken === '') {
            return Response::error('invalid_payload', 'push_token required.', 400);
        }
        $this->deviceService->unregister((int) $auth['user_id'], $pushToken);
        return Response::ok(['ok' => true], 200);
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

