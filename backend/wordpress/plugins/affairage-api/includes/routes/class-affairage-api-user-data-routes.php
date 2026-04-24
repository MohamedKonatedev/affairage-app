<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class User_Data_Routes
{
    private User_Data_Controller $controller;

    public function __construct(User_Data_Controller $controller)
    {
        $this->controller = $controller;
    }

    public function register(): void
    {
        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/favorites', [
            'methods' => 'GET',
            'callback' => [$this->controller, 'list_favorites'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/favorites', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'add_favorite'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/favorites/(?P<articleId>[^/]+)', [
            'methods' => 'DELETE',
            'callback' => [$this->controller, 'delete_favorite'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/preferences', [
            'methods' => 'GET',
            'callback' => [$this->controller, 'get_preferences'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/preferences', [
            'methods' => 'PUT',
            'callback' => [$this->controller, 'put_preferences'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/devices/register', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'register_device'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/devices/unregister', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'unregister_device'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/devices/register-public', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'register_public_device'],
            'permission_callback' => '__return_true',
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/devices/unregister-public', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'unregister_public_device'],
            'permission_callback' => '__return_true',
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/history', [
            'methods' => 'GET',
            'callback' => [$this->controller, 'list_history'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/history', [
            'methods' => 'POST',
            'callback' => [$this->controller, 'add_history'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);

        register_rest_route(AFFAIRAGE_API_NAMESPACE, '/history/(?P<articleId>[^/]+)', [
            'methods' => 'DELETE',
            'callback' => [$this->controller, 'delete_history'],
            'permission_callback' => [$this->controller, 'auth_permission'],
        ]);
    }
}

