<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Preference_Service
{
    private string $table;

    public function __construct()
    {
        global $wpdb;
        $this->table = $wpdb->prefix . 'affairage_user_preferences';
    }

    public static function install_table(): void
    {
        global $wpdb;
        $table = $wpdb->prefix . 'affairage_user_preferences';
        $charset = $wpdb->get_charset_collate();
        $sql = "CREATE TABLE {$table} (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NOT NULL,
            followed_categories LONGTEXT NULL,
            breaking_news TINYINT(1) NOT NULL DEFAULT 1,
            push_enabled TINYINT(1) NOT NULL DEFAULT 1,
            push_all_articles TINYINT(1) NOT NULL DEFAULT 1,
            push_cote_ivoire TINYINT(1) NOT NULL DEFAULT 1,
            newsletter_marketing TINYINT(1) NOT NULL DEFAULT 0,
            newsletter_editorial TINYINT(1) NOT NULL DEFAULT 1,
            newsletter_extras LONGTEXT NULL,
            alert_frequency VARCHAR(32) NOT NULL DEFAULT 'realtime',
            alert_types LONGTEXT NULL,
            updated_at DATETIME NOT NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uq_user_id (user_id),
            KEY idx_updated_at (updated_at)
        ) {$charset};";
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta($sql);
    }

    /**
     * @return array<string, mixed>
     */
    private function default_preferences(): array
    {
        return [
            'followed_categories' => [],
            'breaking_news' => true,
            'push_enabled' => true,
            'push_all_articles' => true,
            'push_cote_ivoire' => true,
            'newsletter_marketing' => false,
            'newsletter_editorial' => true,
            'newsletter_extras' => [
                'countries' => [],
                'category_keys' => [],
                'channel' => 'email',
                'whatsapp' => '',
            ],
            'alert_frequency' => 'realtime',
            'alert_types' => ['breaking', 'category', 'digest'],
        ];
    }

    public function get_for_user(int $userId): array
    {
        global $wpdb;
        $sql = $wpdb->prepare("SELECT * FROM {$this->table} WHERE user_id = %d LIMIT 1", $userId);
        $row = $wpdb->get_row($sql, ARRAY_A);
        if (!$row) {
            return $this->default_preferences();
        }

        return [
            'followed_categories' => $this->decode_json_array($row['followed_categories'] ?? null),
            'breaking_news' => (bool) $row['breaking_news'],
            'push_enabled' => (bool) $row['push_enabled'],
            'push_all_articles' => !array_key_exists('push_all_articles', $row) || $row['push_all_articles'] === null
                ? true
                : (bool) $row['push_all_articles'],
            'push_cote_ivoire' => !array_key_exists('push_cote_ivoire', $row) || $row['push_cote_ivoire'] === null
                ? true
                : (bool) $row['push_cote_ivoire'],
            'newsletter_marketing' => (bool) $row['newsletter_marketing'],
            'newsletter_editorial' => (bool) $row['newsletter_editorial'],
            'newsletter_extras' => $this->decode_newsletter_extras($row['newsletter_extras'] ?? null),
            'alert_frequency' => (string) ($row['alert_frequency'] ?: 'realtime'),
            'alert_types' => $this->decode_json_array($row['alert_types'] ?? null),
        ];
    }

    public function upsert_for_user(int $userId, array $payload): void
    {
        global $wpdb;
        $now = current_time('mysql', true);
        $existing = $wpdb->get_var($wpdb->prepare("SELECT id FROM {$this->table} WHERE user_id = %d LIMIT 1", $userId));

        $newsletter_extras = $this->sanitize_newsletter_extras($payload['newsletter_extras'] ?? null);

        $data = [
            'user_id' => $userId,
            'followed_categories' => wp_json_encode($this->sanitize_string_array($payload['followed_categories'] ?? [])),
            'breaking_news' => !empty($payload['breaking_news']) ? 1 : 0,
            'push_enabled' => !empty($payload['push_enabled']) ? 1 : 0,
            'push_all_articles' => !isset($payload['push_all_articles']) || !empty($payload['push_all_articles']) ? 1 : 0,
            'push_cote_ivoire' => !isset($payload['push_cote_ivoire']) || !empty($payload['push_cote_ivoire']) ? 1 : 0,
            'newsletter_marketing' => !empty($payload['newsletter_marketing']) ? 1 : 0,
            'newsletter_editorial' => array_key_exists('newsletter_editorial', $payload) && !$payload['newsletter_editorial'] ? 0 : 1,
            'newsletter_extras' => wp_json_encode($newsletter_extras),
            'alert_frequency' => $this->sanitize_frequency((string) ($payload['alert_frequency'] ?? 'realtime')),
            'alert_types' => wp_json_encode($this->sanitize_string_array($payload['alert_types'] ?? ['breaking', 'category', 'digest'])),
            'updated_at' => $now,
        ];

        if ($existing) {
            $wpdb->update(
                $this->table,
                $data,
                ['user_id' => $userId],
                ['%d', '%s', '%d', '%d', '%d', '%d', '%d', '%d', '%s', '%s', '%s', '%s'],
                ['%d']
            );
            return;
        }

        $data['created_at'] = $now;
        $wpdb->insert(
            $this->table,
            $data,
            ['%d', '%s', '%d', '%d', '%d', '%d', '%d', '%d', '%s', '%s', '%s', '%s', '%s']
        );
    }

    private function sanitize_string_array(array $values): array
    {
        $clean = array_values(array_filter(array_map(static function ($v) {
            return is_scalar($v) ? sanitize_text_field((string) $v) : null;
        }, $values)));
        return array_values(array_unique($clean));
    }

    private function sanitize_frequency(string $value): string
    {
        $allowed = ['realtime', 'hourly', 'daily', 'weekly'];
        return in_array($value, $allowed, true) ? $value : 'realtime';
    }

    private function decode_json_array(?string $json): array
    {
        if (!$json) {
            return [];
        }
        $decoded = json_decode($json, true);
        return is_array($decoded) ? array_values($decoded) : [];
    }

    /**
     * @return array{countries: string[], category_keys: string[], channel: string, whatsapp: string}
     */
    private function decode_newsletter_extras(?string $json): array
    {
        $def = [
            'countries' => [],
            'category_keys' => [],
            'channel' => 'email',
            'whatsapp' => '',
        ];
        if (!$json) {
            return $def;
        }
        $decoded = json_decode($json, true);
        if (!is_array($decoded)) {
            return $def;
        }
        $countries = isset($decoded['countries']) && is_array($decoded['countries'])
            ? $this->sanitize_string_array($decoded['countries'])
            : [];
        $cat = isset($decoded['category_keys']) && is_array($decoded['category_keys'])
            ? $this->sanitize_string_array($decoded['category_keys'])
            : [];
        $ch = isset($decoded['channel']) && (string) $decoded['channel'] === 'whatsapp' ? 'whatsapp' : 'email';
        $wa = isset($decoded['whatsapp']) ? sanitize_text_field((string) $decoded['whatsapp']) : '';

        return [
            'countries' => $countries,
            'category_keys' => $cat,
            'channel' => $ch,
            'whatsapp' => $wa,
        ];
    }

    /**
     * @param mixed $raw
     * @return array{countries: string[], category_keys: string[], channel: string, whatsapp: string}
     */
    private function sanitize_newsletter_extras($raw): array
    {
        $def = [
            'countries' => [],
            'category_keys' => [],
            'channel' => 'email',
            'whatsapp' => '',
        ];
        if (!is_array($raw)) {
            return $def;
        }
        $countries = isset($raw['countries']) && is_array($raw['countries'])
            ? $this->sanitize_string_array($raw['countries'])
            : [];
        $cat = isset($raw['category_keys']) && is_array($raw['category_keys'])
            ? $this->sanitize_string_array($raw['category_keys'])
            : [];
        $ch = isset($raw['channel']) && (string) $raw['channel'] === 'whatsapp' ? 'whatsapp' : 'email';
        $wa = isset($raw['whatsapp']) ? sanitize_text_field((string) $raw['whatsapp']) : '';

        return [
            'countries' => $countries,
            'category_keys' => $cat,
            'channel' => $ch,
            'whatsapp' => $wa,
        ];
    }
}

