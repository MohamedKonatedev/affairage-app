<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Response
{
    public static function ok(array $data = [], int $status = 200): \WP_REST_Response
    {
        return new \WP_REST_Response($data, $status);
    }

    public static function error(string $code, string $message, int $status = 400, array $extra = []): \WP_Error
    {
        return new \WP_Error($code, $message, array_merge(['status' => $status], $extra));
    }
}

