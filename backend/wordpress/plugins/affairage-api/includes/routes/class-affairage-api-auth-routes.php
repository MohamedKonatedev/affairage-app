<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Auth_Routes
{
    private Auth_Controller $controller;

    public function __construct(Auth_Controller $controller)
    {
        $this->controller = $controller;
    }

    public function register(): void
    {
        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/register', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'register'],
            'permission_callback' => [$this->controller, 'public_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/login', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'login'],
            'permission_callback' => [$this->controller, 'public_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/logout', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'logout'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/logout-all', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'logout_all'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/me', [
            'methods' => 'GET',
            'callback' => [$this->controller, 'me'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/refresh', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'refresh'],
            'permission_callback' => [$this->controller, 'public_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/forgot-password', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'forgot_password'],
            'permission_callback' => [$this->controller, 'public_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/resend-verification', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'resend_verification'],
            'permission_callback' => [$this->controller, 'public_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/verify-email', [
            'methods' => 'GET',
            'callback' => [$this->controller, 'verify_email'],
            'permission_callback' => [$this->controller, 'public_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/reset-password', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'reset_password'],
            'permission_callback' => [$this->controller, 'public_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/open-reset-password', [
            'methods' => 'GET',
            'callback' => [$this->controller, 'open_reset_password'],
            'permission_callback' => [$this->controller, 'public_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/auth/test-email', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'test_email'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);
    }
}

