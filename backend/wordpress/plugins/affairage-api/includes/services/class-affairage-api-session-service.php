<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Session_Service
{
    private string $table;

    public function __construct()
    {
        global $wpdb;
        $this->table = $wpdb->prefix . 'affairage_user_sessions';
    }

    public static function install_table(): void
    {
        global $wpdb;
        $table = $wpdb->prefix . 'affairage_user_sessions';
        $charset = $wpdb->get_charset_collate();

        $sql = "CREATE TABLE {$table} (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NOT NULL,
            refresh_token_hash VARCHAR(255) NOT NULL,
            device_name VARCHAR(191) NULL,
            device_type VARCHAR(64) NULL,
            user_agent VARCHAR(255) NULL,
            ip_address VARCHAR(64) NULL,
            created_at DATETIME NOT NULL,
            last_used_at DATETIME NOT NULL,
            expires_at DATETIME NOT NULL,
            revoked_at DATETIME NULL,
            PRIMARY KEY (id),
            KEY idx_user_id (user_id),
            KEY idx_expires_at (expires_at),
            KEY idx_revoked_at (revoked_at)
        ) {$charset};";

        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta($sql);
    }

    public function create_session(
        int $userId,
        string $refreshToken,
        string $deviceName,
        string $deviceType,
        string $userAgent,
        string $ipAddress,
        int $ttlSeconds
    ): array {
        global $wpdb;
        $now = current_time('mysql', true);
        $expiresAt = gmdate('Y-m-d H:i:s', time() + $ttlSeconds);
        $hash = $this->hash_refresh($refreshToken);

        $wpdb->insert(
            $this->table,
            [
                'user_id' => $userId,
                'refresh_token_hash' => $hash,
                'device_name' => $deviceName ?: null,
                'device_type' => $deviceType ?: null,
                'user_agent' => $userAgent ?: null,
                'ip_address' => $ipAddress ?: null,
                'created_at' => $now,
                'last_used_at' => $now,
                'expires_at' => $expiresAt,
                'revoked_at' => null,
            ],
            ['%d', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s']
        );

        if (!$wpdb->insert_id) {
            throw new \RuntimeException('session_create_failed');
        }

        return [
            'id' => (int) $wpdb->insert_id,
            'expires_at' => strtotime($expiresAt) ?: (time() + $ttlSeconds),
        ];
    }

    public function rotate_refresh_token(
        int $sessionId,
        string $newRefreshToken,
        int $ttlSeconds
    ): int {
        global $wpdb;
        $hash = $this->hash_refresh($newRefreshToken);
        $expiresAt = gmdate('Y-m-d H:i:s', time() + $ttlSeconds);
        $now = current_time('mysql', true);

        $updated = $wpdb->update(
            $this->table,
            [
                'refresh_token_hash' => $hash,
                'last_used_at' => $now,
                'expires_at' => $expiresAt,
            ],
            [
                'id' => $sessionId,
                'revoked_at' => null,
            ],
            ['%s', '%s', '%s'],
            ['%d', '%s']
        );

        if ($updated === false) {
            throw new \RuntimeException('session_rotate_failed');
        }

        return strtotime($expiresAt) ?: (time() + $ttlSeconds);
    }

    public function find_active_session_by_refresh_token(string $refreshToken): ?array
    {
        global $wpdb;
        $hash = $this->hash_refresh($refreshToken);
        $now = gmdate('Y-m-d H:i:s');

        $sql = $wpdb->prepare(
            "SELECT * FROM {$this->table} WHERE refresh_token_hash = %s AND revoked_at IS NULL AND expires_at > %s LIMIT 1",
            $hash,
            $now
        );
        $row = $wpdb->get_row($sql, ARRAY_A);
        return $row ?: null;
    }

    public function find_active_session_by_id(int $sessionId, int $userId): ?array
    {
        global $wpdb;
        $now = gmdate('Y-m-d H:i:s');
        $sql = $wpdb->prepare(
            "SELECT * FROM {$this->table} WHERE id = %d AND user_id = %d AND revoked_at IS NULL AND expires_at > %s LIMIT 1",
            $sessionId,
            $userId,
            $now
        );
        $row = $wpdb->get_row($sql, ARRAY_A);
        return $row ?: null;
    }

    public function revoke_session(int $sessionId): void
    {
        global $wpdb;
        $wpdb->update(
            $this->table,
            ['revoked_at' => current_time('mysql', true)],
            ['id' => $sessionId],
            ['%s'],
            ['%d']
        );
    }

    public function revoke_all_sessions_for_user(int $userId): void
    {
        global $wpdb;
        $wpdb->query(
            $wpdb->prepare(
                "UPDATE {$this->table} SET revoked_at = %s WHERE user_id = %d AND revoked_at IS NULL",
                current_time('mysql', true),
                $userId
            )
        );
    }

    public function list_active_sessions_for_user(int $userId): array
    {
        global $wpdb;
        $now = gmdate('Y-m-d H:i:s');
        $sql = $wpdb->prepare(
            "SELECT id, device_name, device_type, user_agent, ip_address, created_at, last_used_at, expires_at
             FROM {$this->table}
             WHERE user_id = %d AND revoked_at IS NULL AND expires_at > %s
             ORDER BY last_used_at DESC",
            $userId,
            $now
        );
        $rows = $wpdb->get_results($sql, ARRAY_A);
        return is_array($rows) ? $rows : [];
    }

    public function revoke_user_session(int $userId, int $sessionId): bool
    {
        global $wpdb;
        $updated = $wpdb->update(
            $this->table,
            ['revoked_at' => current_time('mysql', true)],
            ['id' => $sessionId, 'user_id' => $userId, 'revoked_at' => null],
            ['%s'],
            ['%d', '%d', '%s']
        );
        return is_int($updated) && $updated > 0;
    }

    private function hash_refresh(string $refreshToken): string
    {
        return hash_hmac('sha256', $refreshToken, wp_salt('secure_auth'));
    }
}

