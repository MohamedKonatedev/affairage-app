<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Analytics_View_Service
{
    private const VIEW_DEDUPE_WINDOW_SECONDS = 45;
    private const RATE_LIMIT_WINDOW_SECONDS = 60;
    private const RATE_LIMIT_MAX_REQUESTS = 180;

    private string $table;

    public function __construct()
    {
        global $wpdb;
        $this->table = $wpdb->prefix . 'affairage_article_views_daily';
    }

    public static function install_table(): void
    {
        global $wpdb;
        $table = $wpdb->prefix . 'affairage_article_views_daily';
        $charset = $wpdb->get_charset_collate();
        $sql = "CREATE TABLE {$table} (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            article_id VARCHAR(191) NOT NULL,
            source_id VARCHAR(64) NOT NULL,
            view_date DATE NOT NULL,
            views_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uq_article_source_date (article_id, source_id, view_date),
            KEY idx_view_date (view_date),
            KEY idx_source_date (source_id, view_date),
            KEY idx_period_group (view_date, source_id, article_id)
        ) {$charset};";
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta($sql);
    }

    public function allow_request_rate(\WP_REST_Request $request): bool
    {
        $fingerprint = $this->request_fingerprint($request);
        $bucketKey = 'affairage_view_rate_' . sha1($fingerprint);
        $count = (int) get_transient($bucketKey);
        if ($count >= self::RATE_LIMIT_MAX_REQUESTS) {
            return false;
        }
        set_transient($bucketKey, (string) ($count + 1), self::RATE_LIMIT_WINDOW_SECONDS);
        return true;
    }

    public function should_count_view(\WP_REST_Request $request, string $articleId, string $sourceId): bool
    {
        $viewerHint = sanitize_text_field((string) $request->get_param('viewer_id'));
        $fingerprint = $viewerHint !== '' ? $viewerHint : $this->request_fingerprint($request);
        $dedupeKey = 'affairage_view_' . sha1($sourceId . '|' . $articleId . '|' . $fingerprint);
        if (get_transient($dedupeKey)) {
            return false;
        }
        set_transient($dedupeKey, '1', self::VIEW_DEDUPE_WINDOW_SECONDS);
        return true;
    }

    private function request_fingerprint(\WP_REST_Request $request): string
    {
        $ip = sanitize_text_field((string) $request->get_header('x-forwarded-for'));
        if ($ip !== '' && strpos($ip, ',') !== false) {
            $ip = trim((string) explode(',', $ip)[0]);
        }
        if ($ip === '') {
            $ip = sanitize_text_field((string) $request->get_header('x-real-ip'));
        }
        if ($ip === '' && isset($_SERVER['REMOTE_ADDR'])) {
            $ip = sanitize_text_field((string) $_SERVER['REMOTE_ADDR']);
        }
        $userAgent = sanitize_text_field((string) $request->get_header('user-agent'));
        return $ip . '|' . $userAgent;
    }

    public function record_view(string $articleId, string $sourceId): void
    {
        global $wpdb;
        $now = current_time('mysql', true);
        $viewDate = gmdate('Y-m-d');
        $wpdb->query(
            $wpdb->prepare(
                "INSERT INTO {$this->table} (article_id, source_id, view_date, views_count, created_at, updated_at)
                 VALUES (%s, %s, %s, 1, %s, %s)
                 ON DUPLICATE KEY UPDATE
                    views_count = views_count + 1,
                    updated_at = VALUES(updated_at)",
                $articleId,
                $sourceId,
                $viewDate,
                $now,
                $now
            )
        );
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function get_most_read(string $period, int $limit = 20, ?string $sourceId = null): array
    {
        global $wpdb;
        $limit = max(1, min(50, $limit));
        $period = strtolower(trim($period));
        $seconds = $period === '7d' ? 7 * DAY_IN_SECONDS : DAY_IN_SECONDS;
        $startDate = gmdate('Y-m-d', time() - $seconds);

        if ($sourceId !== null && $sourceId !== '') {
            $sql = $wpdb->prepare(
                "SELECT article_id, source_id, SUM(views_count) AS views_count, MAX(updated_at) AS last_viewed_at
                 FROM {$this->table}
                 WHERE view_date >= %s
                   AND source_id = %s
                 GROUP BY article_id, source_id
                 ORDER BY views_count DESC, last_viewed_at DESC
                 LIMIT %d",
                $startDate,
                $sourceId,
                $limit
            );
        } else {
            $sql = $wpdb->prepare(
                "SELECT article_id, source_id, SUM(views_count) AS views_count, MAX(updated_at) AS last_viewed_at
                 FROM {$this->table}
                 WHERE view_date >= %s
                 GROUP BY article_id, source_id
                 ORDER BY views_count DESC, last_viewed_at DESC
                 LIMIT %d",
                $startDate,
                $limit
            );
        }
        return $wpdb->get_results($sql, ARRAY_A) ?: [];
    }
}

