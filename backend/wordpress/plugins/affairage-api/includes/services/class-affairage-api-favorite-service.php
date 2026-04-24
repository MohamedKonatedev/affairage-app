<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Favorite_Service
{
    private string $table;

    public function __construct()
    {
        global $wpdb;
        $this->table = $wpdb->prefix . 'affairage_user_favorites';
    }

    public static function install_table(): void
    {
        global $wpdb;
        $table = $wpdb->prefix . 'affairage_user_favorites';
        $charset = $wpdb->get_charset_collate();
        $sql = "CREATE TABLE {$table} (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NOT NULL,
            article_id VARCHAR(191) NOT NULL,
            source_id VARCHAR(64) NOT NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uq_user_article_source (user_id, article_id, source_id),
            KEY idx_user_id (user_id),
            KEY idx_created_at (created_at)
        ) {$charset};";
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta($sql);
    }

    public function list_for_user(int $userId): array
    {
        global $wpdb;
        $sql = $wpdb->prepare(
            "SELECT article_id, source_id, created_at FROM {$this->table} WHERE user_id = %d ORDER BY created_at DESC",
            $userId
        );
        return $wpdb->get_results($sql, ARRAY_A) ?: [];
    }

    public function add(int $userId, string $articleId, string $sourceId): void
    {
        global $wpdb;
        $wpdb->query(
            $wpdb->prepare(
                "INSERT INTO {$this->table} (user_id, article_id, source_id, created_at)
                 VALUES (%d, %s, %s, %s)
                 ON DUPLICATE KEY UPDATE created_at = VALUES(created_at)",
                $userId,
                $articleId,
                $sourceId,
                current_time('mysql', true)
            )
        );
    }

    public function remove(int $userId, string $articleId, ?string $sourceId = null): void
    {
        global $wpdb;
        if ($sourceId) {
            $wpdb->query(
                $wpdb->prepare(
                    "DELETE FROM {$this->table} WHERE user_id = %d AND article_id = %s AND source_id = %s",
                    $userId,
                    $articleId,
                    $sourceId
                )
            );
            return;
        }
        $wpdb->query(
            $wpdb->prepare(
                "DELETE FROM {$this->table} WHERE user_id = %d AND article_id = %s",
                $userId,
                $articleId
            )
        );
    }
}

