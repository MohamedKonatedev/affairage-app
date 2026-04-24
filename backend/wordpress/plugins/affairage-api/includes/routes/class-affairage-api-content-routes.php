<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Content_Routes
{
    private Content_Controller $controller;

    public function __construct(Content_Controller $controller)
    {
        $this->controller = $controller;
    }

    public function register(): void
    {
        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/analytics/view', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'record_view'],
            'permission_callback' => '__return_true',
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/content/most-read', [
            'methods' => 'GET',
            'callback' => [$this->controller, 'get_most_read'],
            'permission_callback' => '__return_true',
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/content/editor-selection', [
            'methods' => 'GET',
            'callback' => [$this->controller, 'get_editor_selection'],
            'permission_callback' => '__return_true',
        ]);
    }
}

