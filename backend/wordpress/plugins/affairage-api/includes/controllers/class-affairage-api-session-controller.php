<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Session_Controller
{
    private Token_Service $tokenService;
    private Session_Service $sessionService;

    public function __construct(Token_Service $tokenService, Session_Service $sessionService)
    {
        $this->tokenService = $tokenService;
        $this->sessionService = $sessionService;
    }

    public function auth_permission(\WP_REST_Request $request): bool
    {
        return (bool) $this->authenticated_context($request);
    }

    public function list_sessions(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $items = $this->sessionService->list_active_sessions_for_user((int) $auth['user_id']);
        $mapped = array_map(function (array $row) use ($auth) {
            return [
                'id' => (int) $row['id'],
                'device_name' => (string) ($row['device_name'] ?? ''),
                'device_type' => (string) ($row['device_type'] ?? ''),
                'user_agent' => (string) ($row['user_agent'] ?? ''),
                'ip_address' => (string) ($row['ip_address'] ?? ''),
                'created_at' => (string) ($row['created_at'] ?? ''),
                'last_used_at' => (string) ($row['last_used_at'] ?? ''),
                'expires_at' => (string) ($row['expires_at'] ?? ''),
                'is_current' => ((int) $row['id'] === (int) $auth['session_id']),
            ];
        }, $items);
        return Response::ok([
            'items' => array_values($mapped),
            'current_session_id' => (int) $auth['session_id'],
        ], 200);
    }

    public function revoke_session(\WP_REST_Request $request)
    {
        $auth = $this->authenticated_context($request);
        if (!$auth) {
            return Response::error('unauthorized', 'Unauthorized.', 401);
        }
        $sessionId = (int) $request->get_param('sessionId');
        if ($sessionId <= 0) {
            return Response::error('invalid_payload', 'sessionId required.', 400);
        }
        $ok = $this->sessionService->revoke_user_session((int) $auth['user_id'], $sessionId);
        if (!$ok) {
            return Response::error('session_not_found', 'Session not found.', 404);
        }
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

