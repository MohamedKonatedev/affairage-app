<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Profile_Service
{
    public function upload_avatar_from_base64(int $userId, string $base64, string $mimeType): array
    {
        $base64 = trim($base64);
        $mimeType = sanitize_text_field($mimeType);
        if ($base64 === '' || $mimeType === '') {
            throw new \RuntimeException('invalid_payload');
        }
        $allowed = [
            'image/jpeg' => 'jpg',
            'image/jpg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/heic' => 'jpg',
            'image/heif' => 'jpg',
        ];
        if (!isset($allowed[$mimeType])) {
            throw new \RuntimeException('invalid_mime');
        }

        if (strpos($base64, 'base64,') !== false) {
            $parts = explode('base64,', $base64, 2);
            $base64 = isset($parts[1]) ? $parts[1] : $base64;
        }
        $binary = base64_decode($base64, true);
        if ($binary === false) {
            throw new \RuntimeException('invalid_payload');
        }
        if (strlen($binary) > 5 * 1024 * 1024) {
            throw new \RuntimeException('payload_too_large');
        }
        $filename = sprintf('affairage-avatar-%d-%d.%s', $userId, time(), $allowed[$mimeType]);
        $upload = wp_upload_bits($filename, null, $binary);
        if (!empty($upload['error'])) {
            throw new \RuntimeException('upload_failed');
        }

        $url = isset($upload['url']) ? esc_url_raw((string) $upload['url']) : '';
        if ($url === '') {
            throw new \RuntimeException('upload_failed');
        }
        update_user_meta($userId, 'affairage_avatar_url', $url);
        return $this->get_profile($userId);
    }

    public function get_profile(int $userId): array
    {
        $user = get_user_by('id', $userId);
        if (!$user) {
            throw new \RuntimeException('user_not_found');
        }
        $uid = (int) $user->ID;
        $first = (string) get_user_meta($uid, 'first_name', true);
        $last = (string) get_user_meta($uid, 'last_name', true);

        return [
            'id' => $uid,
            'email' => (string) $user->user_email,
            'display_name' => (string) $user->display_name,
            'username' => (string) $user->user_login,
            'avatar_url' => (string) get_user_meta($uid, 'affairage_avatar_url', true),
            'first_name' => $first,
            'last_name' => $last,
            'phone' => (string) get_user_meta($uid, 'affairage_phone', true),
            'country' => (string) get_user_meta($uid, 'affairage_country', true),
        ];
    }

    public function update_profile(int $userId, array $payload): array
    {
        $hasAny = false;
        if (isset($payload['display_name']) && (string) $payload['display_name'] !== '') {
            $hasAny = true;
        }
        if (isset($payload['avatar_url'])) {
            $hasAny = true;
        }
        if (isset($payload['first_name']) || isset($payload['last_name']) || isset($payload['phone']) || isset($payload['country'])) {
            $hasAny = true;
        }
        if (!$hasAny) {
            throw new \RuntimeException('invalid_payload');
        }

        if (isset($payload['display_name']) && (string) $payload['display_name'] !== '') {
            $displayName = sanitize_text_field((string) $payload['display_name']);
            $result = wp_update_user([
                'ID' => $userId,
                'display_name' => $displayName,
            ]);
            if (is_wp_error($result)) {
                throw new \RuntimeException('profile_update_failed');
            }
        }
        if (array_key_exists('first_name', $payload)) {
            update_user_meta($userId, 'first_name', sanitize_text_field((string) $payload['first_name']));
        }
        if (array_key_exists('last_name', $payload)) {
            update_user_meta($userId, 'last_name', sanitize_text_field((string) $payload['last_name']));
        }
        if (array_key_exists('phone', $payload)) {
            update_user_meta($userId, 'affairage_phone', sanitize_text_field((string) $payload['phone']));
        }
        if (array_key_exists('country', $payload)) {
            update_user_meta($userId, 'affairage_country', sanitize_text_field((string) $payload['country']));
        }
        if (array_key_exists('avatar_url', $payload)) {
            $avatarUrl = $payload['avatar_url'] ? esc_url_raw((string) $payload['avatar_url']) : '';
            update_user_meta($userId, 'affairage_avatar_url', $avatarUrl);
        }
        return $this->get_profile($userId);
    }

    public function change_password(int $userId, string $currentPassword, string $newPassword): void
    {
        if (strlen($newPassword) < 6) {
            throw new \RuntimeException('short_password');
        }
        $user = get_user_by('id', $userId);
        if (!$user) {
            throw new \RuntimeException('user_not_found');
        }
        if (!wp_check_password($currentPassword, $user->user_pass, $user->ID)) {
            throw new \RuntimeException('invalid_current_password');
        }
        wp_set_password($newPassword, $userId);
    }
}

