<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Session_Routes
{
    private Session_Controller $controller;

    public function __construct(Session_Controller $controller)
    {
        $this->controller = $controller;
    }

    public function register(): void
    {
        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/sessions', [
            'methods' => 'GET',
            'callback' => [$this->controller, 'list_sessions'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/sessions/(?P<sessionId>\d+)', [
            'methods' => 'DELETE',
            'callback' => [$this->controller, 'revoke_session'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);
    }
}

