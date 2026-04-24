<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class History_Service
{
    private string $table;

    public function __construct()
    {
        global $wpdb;
        $this->table = $wpdb->prefix . 'affairage_user_history';
    }

    public static function install_table(): void
    {
        global $wpdb;
        $table = $wpdb->prefix . 'affairage_user_history';
        $charset = $wpdb->get_charset_collate();
        $sql = "CREATE TABLE {$table} (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NOT NULL,
            article_id VARCHAR(191) NOT NULL,
            source_id VARCHAR(64) NOT NULL,
            viewed_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uq_user_article_source (user_id, article_id, source_id),
            KEY idx_user_viewed_at (user_id, viewed_at)
        ) {$charset};";
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta($sql);
    }

    public function upsert_view(int $userId, string $articleId, string $sourceId): void
    {
        global $wpdb;
        $wpdb->query(
            $wpdb->prepare(
                "INSERT INTO {$this->table} (user_id, article_id, source_id, viewed_at)
                 VALUES (%d, %s, %s, %s)
                 ON DUPLICATE KEY UPDATE viewed_at = VALUES(viewed_at)",
                $userId,
                $articleId,
                $sourceId,
                current_time('mysql', true)
            )
        );
    }

    public function list_for_user(int $userId, int $limit = 60): array
    {
        global $wpdb;
        $sql = $wpdb->prepare(
            "SELECT article_id, source_id, viewed_at
             FROM {$this->table}
             WHERE user_id = %d
             ORDER BY viewed_at DESC
             LIMIT %d",
            $userId,
            max(1, min(200, $limit))
        );
        return $wpdb->get_results($sql, ARRAY_A) ?: [];
    }

    public function delete_for_user(int $userId): void
    {
        global $wpdb;
        $wpdb->query($wpdb->prepare("DELETE FROM {$this->table} WHERE user_id = %d", $userId));
    }

    public function delete_entry(int $userId, string $articleId, string $sourceId): int
    {
        global $wpdb;
        $deleted = $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$this->table} WHERE user_id = %d AND article_id = %s AND source_id = %s",
                $userId,
                $articleId,
                $sourceId
            )
        );
        return (int) $deleted;
    }
}

