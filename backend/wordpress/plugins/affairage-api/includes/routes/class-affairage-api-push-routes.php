<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Push_Routes
{
    private Push_Controller $controller;

    public function __construct(Push_Controller $controller)
    {
        $this->controller = $controller;
    }

    public function register(): void
    {
        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/push/test', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'send_test'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/push/broadcast', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'send_broadcast'],
            'permission_callback' => [$this->controller, 'admin_permission'],
        ]);
    }
}

