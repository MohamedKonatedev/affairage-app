<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Newsletter_Service
{
    private string $table;
    private Mail_Service $mailService;

    public function __construct(Mail_Service $mailService)
    {
        global $wpdb;
        $this->table = $wpdb->prefix . 'affairage_newsletter_subscribers';
        $this->mailService = $mailService;
    }

    public static function install_table(): void
    {
        global $wpdb;
        $table = $wpdb->prefix . 'affairage_newsletter_subscribers';
        $charset = $wpdb->get_charset_collate();
        $sql = "CREATE TABLE {$table} (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NULL,
            email VARCHAR(191) NOT NULL,
            editorial_enabled TINYINT(1) NOT NULL DEFAULT 1,
            marketing_enabled TINYINT(1) NOT NULL DEFAULT 0,
            provider VARCHAR(64) NOT NULL DEFAULT 'internal',
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY uq_email (email),
            KEY idx_user_id (user_id)
        ) {$charset};";
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta($sql);
    }

    public function sync_from_preferences(int $userId, string $email, array $prefs): void
    {
        global $wpdb;
        $email = sanitize_email($email);
        if (!$email) return;

        $editorial = !empty($prefs['newsletter_editorial']) ? 1 : 0;
        $marketing = !empty($prefs['newsletter_marketing']) ? 1 : 0;
        $enabled = $editorial || $marketing;
        $extras = isset($prefs['newsletter_extras']) && is_array($prefs['newsletter_extras']) ? $prefs['newsletter_extras'] : [];
        $now = current_time('mysql', true);
        $existing = $wpdb->get_row(
            $wpdb->prepare("SELECT id, editorial_enabled, marketing_enabled FROM {$this->table} WHERE email = %s LIMIT 1", $email),
            ARRAY_A
        );

        if (!$enabled) {
            if ($existing) {
                $wpdb->update(
                    $this->table,
                    [
                        'editorial_enabled' => 0,
                        'marketing_enabled' => 0,
                        'updated_at' => $now,
                    ],
                    ['id' => (int) $existing['id']],
                    ['%d', '%d', '%s'],
                    ['%d']
                );
            }
            return;
        }

        if ($existing) {
            $prevEditorial = (int) ($existing['editorial_enabled'] ?? 0);
            $prevMarketing = (int) ($existing['marketing_enabled'] ?? 0);
            $wpdb->update(
                $this->table,
                [
                    'user_id' => $userId,
                    'editorial_enabled' => $editorial,
                    'marketing_enabled' => $marketing,
                    'updated_at' => $now,
                ],
                ['id' => (int) $existing['id']],
                ['%d', '%d', '%d', '%s'],
                ['%d']
            );
            if (($prevEditorial === 0 && $editorial === 1) || ($prevMarketing === 0 && $marketing === 1)) {
                $this->notify_newsletter_team($email, (bool) $editorial, (bool) $marketing, $extras);
            }
            return;
        }

        $wpdb->insert(
            $this->table,
            [
                'user_id' => $userId,
                'email' => $email,
                'editorial_enabled' => $editorial,
                'marketing_enabled' => $marketing,
                'provider' => 'internal',
                'created_at' => $now,
                'updated_at' => $now,
            ],
            ['%d', '%s', '%d', '%d', '%s', '%s', '%s']
        );
        $this->notify_newsletter_team($email, (bool) $editorial, (bool) $marketing, $extras);
    }

    private function notify_newsletter_team(string $email, bool $editorial, bool $marketing, array $extras = []): void
    {
        $to = 'newsletter@affairage.ci';
        $subject = '[AFFAIRAGE] Nouvelle inscription newsletter';
        $exLine = '';
        if (!empty($extras)) {
            $exLine = '<br/>Pays: ' . esc_html(wp_json_encode($extras['countries'] ?? []))
                . '<br/>Catégories: ' . esc_html(wp_json_encode($extras['category_keys'] ?? []))
                . '<br/>Canal: ' . esc_html((string) ($extras['channel'] ?? 'email'))
                . '<br/>WhatsApp: ' . esc_html((string) ($extras['whatsapp'] ?? ''));
        }
        $html = $this->mailService->render_brand_template(
            'Nouvelle inscription newsletter',
            sprintf(
                'Email: %s<br/>Editorial: %s<br/>Marketing: %s%s',
                esc_html($email),
                $editorial ? 'oui' : 'non',
                $marketing ? 'oui' : 'non',
                $exLine
            )
        );
        $ok = $this->mailService->send_html($to, $subject, $html, ['type' => 'admin-newsletter']);
        if (!$ok) {
            error_log('[AFFAIRAGE][MAIL] Newsletter team notification failed.');
        }
    }
}

