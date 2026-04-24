<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Device_Service
{
    private string $table;

    public function __construct()
    {
        global $wpdb;
        $this->table = $wpdb->prefix . 'affairage_user_devices';
    }

    public static function install_table(): void
    {
        global $wpdb;
        $table = $wpdb->prefix . 'affairage_user_devices';
        $charset = $wpdb->get_charset_collate();
        $sql = "CREATE TABLE {$table} (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NOT NULL,
            push_token VARCHAR(255) NOT NULL,
            device_type VARCHAR(64) NULL,
            device_name VARCHAR(191) NULL,
            user_agent VARCHAR(255) NULL,
            last_used_at DATETIME NOT NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uq_user_token (user_id, push_token),
            KEY idx_user_id (user_id),
            KEY idx_last_used_at (last_used_at)
        ) {$charset};";

        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta($sql);
    }

    public function upsert(int $userId, string $pushToken, string $deviceType, string $deviceName, string $userAgent): void
    {
        global $wpdb;
        $now = current_time('mysql', true);
        // Ensure same token is not linked to multiple accounts on shared devices.
        $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$this->table} WHERE push_token = %s AND user_id <> %d",
                $pushToken,
                $userId
            )
        );
        $wpdb->query(
            $wpdb->prepare(
                "INSERT INTO {$this->table} (user_id, push_token, device_type, device_name, user_agent, last_used_at, created_at)
                 VALUES (%d, %s, %s, %s, %s, %s, %s)
                 ON DUPLICATE KEY UPDATE
                    device_type = VALUES(device_type),
                    device_name = VALUES(device_name),
                    user_agent = VALUES(user_agent),
                    last_used_at = VALUES(last_used_at)",
                $userId,
                $pushToken,
                $deviceType,
                $deviceName,
                $userAgent,
                $now,
                $now
            )
        );
    }

    public function unregister(int $userId, string $pushToken): void
    {
        global $wpdb;
        $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$this->table} WHERE user_id = %d AND push_token = %s",
                $userId,
                $pushToken
            )
        );
    }

    /** Jetons enregistrés sans compte (user_id = 0). */
    public function unregister_guest_device(string $pushToken): void
    {
        global $wpdb;
        $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$this->table} WHERE user_id = 0 AND push_token = %s",
                $pushToken
            )
        );
    }

    public function unregister_all_for_user(int $userId): void
    {
        global $wpdb;
        $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$this->table} WHERE user_id = %d",
                $userId
            )
        );
    }

    public function list_tokens_for_user(int $userId): array
    {
        global $wpdb;
        $rows = $wpdb->get_col(
            $wpdb->prepare(
                "SELECT push_token FROM {$this->table} WHERE user_id = %d",
                $userId
            )
        );
        return is_array($rows) ? array_values(array_filter(array_map('strval', $rows))) : [];
    }

    public function list_tokens_for_push_enabled_users(): array
    {
        return $this->list_tokens_eligible_for_payload(['type' => 'general']);
    }

    /**
     * @param array{type?: string} $payload Minimal payload to derive targeting (e.g. breaking vs general).
     */
    public function list_tokens_eligible_for_payload(array $payload): array
    {
        global $wpdb;
        $prefsTable = $wpdb->prefix . 'affairage_user_preferences';
        $type = (string) ($payload['type'] ?? 'general');

        if ($type === 'breaking') {
            $sql = "SELECT d.push_token
                    FROM {$this->table} d
                    LEFT JOIN {$prefsTable} p ON p.user_id = d.user_id
                    WHERE p.user_id IS NULL OR (p.push_enabled = 1 AND p.breaking_news = 1)";
        } elseif ($type === 'cote_ivoire') {
            // Uniquement les comptes qui ont explicitement activé le canal CI (pas d’opt-in implicite via NULL).
            $sql = "SELECT d.push_token
                    FROM {$this->table} d
                    LEFT JOIN {$prefsTable} p ON p.user_id = d.user_id
                    WHERE p.push_enabled = 1 AND p.push_cote_ivoire = 1";
        } else {
            $sql = "SELECT d.push_token
                    FROM {$this->table} d
                    LEFT JOIN {$prefsTable} p ON p.user_id = d.user_id
                    WHERE p.user_id IS NULL OR (p.push_enabled = 1 AND (p.push_all_articles IS NULL OR p.push_all_articles = 1))";
        }

        $rows = $wpdb->get_col($sql);
        return is_array($rows) ? array_values(array_filter(array_map('strval', $rows))) : [];
    }

    public function delete_by_token(string $pushToken): void
    {
        global $wpdb;
        $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$this->table} WHERE push_token = %s",
                $pushToken
            )
        );
    }
}

