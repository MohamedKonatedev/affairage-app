<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Mail_Service
{
    private const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
    private const DEFAULT_SENDER_EMAIL = 'no-reply@affairage.ci';
    private const DEFAULT_SENDER_NAME = 'AFFAIRAGE';

    public function send_html(string $to, string $subject, string $html, array $meta = []): bool
    {
        $apiKey = $this->get_brevo_api_key();
        if (!$apiKey) {
            error_log('[AFFAIRAGE][MAIL] Missing Brevo API key.');
            return false;
        }

        $payload = [
            'sender' => [
                'name' => self::DEFAULT_SENDER_NAME,
                'email' => self::DEFAULT_SENDER_EMAIL,
            ],
            'to' => [[
                'email' => sanitize_email($to),
            ]],
            'subject' => $subject,
            'htmlContent' => $html,
            'headers' => [
                'X-Affairage-Mail' => isset($meta['type']) ? (string) $meta['type'] : 'generic',
            ],
        ];

        $res = wp_remote_post(self::BREVO_ENDPOINT, [
            'timeout' => 20,
            'headers' => [
                'Accept' => 'application/json',
                'Content-Type' => 'application/json',
                'api-key' => $apiKey,
            ],
            'body' => wp_json_encode($payload),
        ]);

        if (is_wp_error($res)) {
            error_log('[AFFAIRAGE][MAIL] Brevo request failed: ' . $res->get_error_message());
            return false;
        }

        $status = (int) wp_remote_retrieve_response_code($res);
        if ($status < 200 || $status >= 300) {
            $body = (string) wp_remote_retrieve_body($res);
            error_log('[AFFAIRAGE][MAIL] Brevo non-2xx response: ' . $status . ' body=' . $body);
            return false;
        }

        return true;
    }

    public function render_brand_template(string $title, string $intro, string $ctaUrl = '', string $ctaLabel = ''): string
    {
        $logoUrl = $this->get_brand_logo_url();
        $logo = '';
        if ($logoUrl !== '') {
            $logo = '<div style="margin-bottom:14px;">'
                . '<img src="' . esc_url($logoUrl) . '" alt="AFFAIRAGE" style="height:34px;max-width:180px;display:block;" />'
                . '</div>';
        }
        $cta = '';
        if ($ctaUrl !== '' && $ctaLabel !== '') {
            $cta = '<p style="margin:20px 0 0;">'
                . '<a href="' . esc_url($ctaUrl) . '" style="background:#ff6907;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;display:inline-block;">'
                . esc_html($ctaLabel)
                . '</a></p>';
        }
        return '<html><body style="font-family:Arial,sans-serif;background:#f6f7f9;padding:24px;">'
            . '<div style="max-width:560px;margin:auto;background:#fff;border-radius:12px;padding:24px;border:1px solid #eee;">'
            . $logo
            . '<div style="font-size:12px;letter-spacing:0.8px;color:#888;text-transform:uppercase;margin-bottom:8px;">AFFAIRAGE</div>'
            . '<h2 style="margin:0 0 12px;color:#111;">' . esc_html($title) . '</h2>'
            . '<p style="color:#333;line-height:1.55;margin:0;">' . wp_kses_post($intro) . '</p>'
            . $cta
            . '<p style="color:#666;font-size:12px;margin-top:18px;">Cet email automatique a été envoyé par AFFAIRAGE &lt;no-reply@affairage.ci&gt;.</p>'
            . '<p style="color:#666;font-size:12px;margin-top:6px;">Si vous n’êtes pas à l’origine de cette action, contactez-nous rapidement à contact@affairage.ci.</p>'
            . '</div></body></html>';
    }

    private function get_brand_logo_url(): string
    {
        if (defined('AFFAIRAGE_MAIL_LOGO_URL') && AFFAIRAGE_MAIL_LOGO_URL) {
            return esc_url_raw((string) AFFAIRAGE_MAIL_LOGO_URL);
        }

        $customLogoId = (int) get_theme_mod('custom_logo');
        if ($customLogoId > 0) {
            $customLogoUrl = wp_get_attachment_image_url($customLogoId, 'full');
            if (is_string($customLogoUrl) && $customLogoUrl !== '') {
                return esc_url_raw($customLogoUrl);
            }
        }

        return esc_url_raw(home_url('/wp-content/uploads/affairage-logo.png'));
    }

    private function get_brevo_api_key(): string
    {
        if (defined('AFFAIRAGE_BREVO_API_KEY') && AFFAIRAGE_BREVO_API_KEY) {
            return (string) AFFAIRAGE_BREVO_API_KEY;
        }
        return '';
    }
}

