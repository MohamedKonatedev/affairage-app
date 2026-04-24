<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Editor_Selection_Service
{
    private string $table;

    public function __construct()
    {
        global $wpdb;
        $this->table = $wpdb->prefix . 'affairage_editor_selection';
    }

    public static function install_table(): void
    {
        global $wpdb;
        $table = $wpdb->prefix . 'affairage_editor_selection';
        $charset = $wpdb->get_charset_collate();
        $sql = "CREATE TABLE {$table} (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            article_id VARCHAR(191) NOT NULL,
            source_id VARCHAR(64) NOT NULL,
            selection_date DATE NOT NULL,
            position INT UNSIGNED NOT NULL DEFAULT 0,
            is_active TINYINT(1) NOT NULL DEFAULT 1,
            created_by BIGINT UNSIGNED NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uq_selection_slot (selection_date, position),
            UNIQUE KEY uq_article_source_day (selection_date, article_id, source_id),
            KEY idx_selection_active (selection_date, is_active)
        ) {$charset};";
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta($sql);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function get_selection_for_date(string $date, int $limit = 10): array
    {
        global $wpdb;
        $limit = max(1, min(30, $limit));
        $sql = $wpdb->prepare(
            "SELECT article_id, source_id, selection_date, position, is_active, created_by, created_at
             FROM {$this->table}
             WHERE selection_date = %s
               AND is_active = 1
             ORDER BY position ASC, created_at ASC
             LIMIT %d",
            $date,
            $limit
        );
        return $wpdb->get_results($sql, ARRAY_A) ?: [];
    }

    /**
     * Fallback : articles récents avec image.
     *
     * @return array<int, array<string, mixed>>
     */
    public function get_recent_with_image_fallback(int $limit = 10): array
    {
        $limit = max(1, min(30, $limit));
        $query = new \WP_Query([
            'post_type' => 'post',
            'post_status' => 'publish',
            'posts_per_page' => $limit,
            'ignore_sticky_posts' => true,
            'meta_query' => [
                [
                    'key' => '_thumbnail_id',
                    'compare' => 'EXISTS',
                ],
            ],
            'orderby' => 'date',
            'order' => 'DESC',
            'no_found_rows' => true,
        ]);

        $items = [];
        foreach ($query->posts as $idx => $post) {
            if (!($post instanceof \WP_Post)) {
                continue;
            }
            $items[] = [
                'article_id' => (string) $post->ID,
                'source_id' => 'affairage',
                'selection_date' => gmdate('Y-m-d'),
                'position' => $idx + 1,
                'is_active' => 1,
                'created_by' => null,
                'created_at' => (string) $post->post_date_gmt,
            ];
        }
        return $items;
    }
}

