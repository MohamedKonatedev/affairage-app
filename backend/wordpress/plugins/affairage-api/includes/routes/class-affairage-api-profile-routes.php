<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Profile_Routes
{
    private Profile_Controller $controller;

    public function __construct(Profile_Controller $controller)
    {
        $this->controller = $controller;
    }

    public function register(): void
    {
        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/profile', [
            'methods' => 'GET',
            'callback' => [$this->controller, 'get_profile'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/profile', [
            'methods' => 'PUT',
            'callback' => [$this->controller, 'put_profile'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/profile/change-password', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'change_password'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/profile/delete-account', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'delete_account'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/profile/avatar', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'upload_avatar'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);
    }
}

