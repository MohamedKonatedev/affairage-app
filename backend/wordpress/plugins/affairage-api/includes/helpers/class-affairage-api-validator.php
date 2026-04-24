<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Validator
{
    public static function email(string $value): bool
    {
        return (bool) is_email($value);
    }

    public static function password(string $value): bool
    {
        return strlen($value) >= 6;
    }
}

