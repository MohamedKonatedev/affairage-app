<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Push_Service
{
    private const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
    /** ~3 lines on typical iPhone notification width (French text). */
    private const PUSH_BODY_MAX_CHARS = 118;
    private Device_Service $deviceService;
    private Preference_Service $preferenceService;

    public function __construct(Device_Service $deviceService, Preference_Service $preferenceService)
    {
        $this->deviceService = $deviceService;
        $this->preferenceService = $preferenceService;
    }

    public function send_test_to_user(int $userId, array $payload): array
    {
        $prefs = $this->preferenceService->get_for_user($userId);
        if (!$this->should_send_by_preferences($prefs, $payload)) {
            return ['sent' => 0, 'invalid_removed' => 0, 'reason' => 'disabled_by_preferences'];
        }

        $tokens = $this->sanitize_tokens($this->deviceService->list_tokens_for_user($userId));
        return $this->dispatch_to_tokens($tokens, $payload);
    }

    public function send_broadcast(array $payload): array
    {
        $tokens = $this->sanitize_tokens($this->deviceService->list_tokens_eligible_for_payload($payload));
        return $this->dispatch_to_tokens($tokens, $payload);
    }

    public function send_breaking_news_for_post(\WP_Post $post): array
    {
        $title = self::normalize_push_text(wp_strip_all_tags($post->post_title ?: 'Nouveau contenu AFFAIRAGE'));
        $excerpt = self::normalize_push_text(wp_strip_all_tags((string) $post->post_excerpt));
        $content = self::normalize_push_text(wp_strip_all_tags((string) $post->post_content));
        $bodySource = $excerpt !== '' ? $excerpt : $content;
        $body = self::format_breaking_body(
            $bodySource !== '' ? $bodySource : 'Un nouvel article est disponible.'
        );

        $imageUrl = '';
        $thumbId = (int) get_post_thumbnail_id($post);
        if ($thumbId > 0) {
            foreach (['full', 'large', 'medium_large', 'medium'] as $size) {
                $u = wp_get_attachment_image_url($thumbId, $size);
                if (is_string($u) && $u !== '') {
                    $imageUrl = self::normalize_push_image_url($u);
                    if ($imageUrl !== '') {
                        break;
                    }
                }
            }
        }
        if ($imageUrl === '') {
            $imageUrl = self::extract_first_upload_image_from_post_content($post);
        }

        if (defined('AFFAIRAGE_LOG_PUSH_IMAGE_DIAG') && AFFAIRAGE_LOG_PUSH_IMAGE_DIAG) {
            error_log('[affairage_push_image_diag_breaking_local] ' . wp_json_encode([
                'sourceId' => 'affairage',
                'postId' => (int) $post->ID,
                'title' => mb_substr($title, 0, 160),
                'thumb_id' => $thumbId,
                'imageUrl_final' => mb_substr($imageUrl, 0, 300),
            ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
        }

        return $this->send_broadcast([
            'title' => $title,
            'body' => $body,
            'type' => 'breaking',
            'postId' => (int) $post->ID,
            'url' => (string) get_permalink($post),
            'sourceId' => 'affairage',
            'sourceName' => 'AFFAIRAGE.CI',
            'category' => '',
            'imageUrl' => $imageUrl,
        ]);
    }

    private function dispatch_to_tokens(array $tokens, array $payload): array
    {
        if (empty($tokens)) {
            return ['sent' => 0, 'invalid_removed' => 0];
        }

        $sent = 0;
        $invalidRemoved = 0;
        $title = self::normalize_push_text((string) ($payload['title'] ?? 'AFFAIRAGE'));
        $body = self::normalize_push_text((string) ($payload['body'] ?? 'Nouvelle notification'));
        $body = self::truncate_push_body_plain($body, self::PUSH_BODY_MAX_CHARS);
        $type = sanitize_text_field((string) ($payload['type'] ?? 'general'));
        $postId = (int) ($payload['postId'] ?? 0);
        $url = esc_url_raw((string) ($payload['url'] ?? ''));
        $sourceId = sanitize_text_field((string) ($payload['sourceId'] ?? ''));
        $sourceName = sanitize_text_field((string) ($payload['sourceName'] ?? ''));
        $rawImageUrl = (string) ($payload['imageUrl'] ?? '');
        $imageUrl = self::normalize_push_image_url($rawImageUrl);

        if (defined('AFFAIRAGE_LOG_PUSH_IMAGE_DIAG') && AFFAIRAGE_LOG_PUSH_IMAGE_DIAG) {
            error_log('[affairage_push_image_diag] ' . wp_json_encode([
                'sourceId' => $sourceId,
                'postId' => $postId,
                'title' => mb_substr($title, 0, 160),
                'imageUrl_raw' => mb_substr($rawImageUrl, 0, 300),
                'imageUrl_normalized' => mb_substr($imageUrl, 0, 300),
                'richContent_will_set' => $imageUrl !== '',
            ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
        }

        $chunks = array_chunk($tokens, 100);
        foreach ($chunks as $chunk) {
            $messages = array_map(static function (string $token) use ($title, $body, $type, $postId, $url, $sourceId, $sourceName, $imageUrl) {
                $data = [
                    'type' => $type,
                    'postId' => $postId > 0 ? $postId : null,
                    'url' => $url ?: null,
                    'sourceId' => $sourceId ?: null,
                    'sourceName' => $sourceName ?: null,
                ];
                if ($imageUrl !== '') {
                    $data['imageUrl'] = $imageUrl;
                    $data['mediaUrl'] = $imageUrl;
                }

                $msg = [
                    'to' => $token,
                    'sound' => 'default',
                    'title' => $title,
                    'body' => $body,
                    'data' => $data,
                    'priority' => 'high',
                ];
                if ($imageUrl !== '') {
                    $msg['mutableContent'] = true;
                    $msg['richContent'] = ['image' => $imageUrl];
                    // Compatibility fallback for clients that parse a top-level image field.
                    $msg['image'] = $imageUrl;
                }

                return $msg;
            }, $chunk);

            if (defined('AFFAIRAGE_LOG_PUSH_IMAGE_DIAG') && AFFAIRAGE_LOG_PUSH_IMAGE_DIAG && !empty($messages) && is_array($messages[0])) {
                $sample = $messages[0];
                if (isset($sample['to'])) {
                    $sample['to'] = '[redacted]';
                }
                error_log('[affairage_push_image_diag_expo_payload] ' . wp_json_encode($sample, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
            }

            if (defined('AFFAIRAGE_LOG_PUSH_PAYLOAD') && AFFAIRAGE_LOG_PUSH_PAYLOAD && !empty($messages) && is_array($messages[0])) {
                $redacted = $messages[0];
                if (isset($redacted['to'])) {
                    $redacted['to'] = '[redacted]';
                }
                error_log('affairage_push_one ' . wp_json_encode($redacted));
            }

            $res = wp_remote_post(self::EXPO_PUSH_URL, [
                'timeout' => 15,
                'headers' => [
                    'Accept' => 'application/json',
                    'Content-Type' => 'application/json',
                ],
                'body' => wp_json_encode($messages),
            ]);

            if (is_wp_error($res)) {
                continue;
            }

            $raw = wp_remote_retrieve_body($res);
            $parsed = json_decode((string) $raw, true);
            if (!is_array($parsed) || !isset($parsed['data']) || !is_array($parsed['data'])) {
                continue;
            }

            foreach ($parsed['data'] as $idx => $item) {
                $status = is_array($item) ? (string) ($item['status'] ?? '') : '';
                if ($status === 'ok') {
                    $sent += 1;
                    continue;
                }

                $error = is_array($item) ? (string) ($item['details']['error'] ?? '') : '';
                if ($error === 'DeviceNotRegistered') {
                    $badToken = $chunk[$idx] ?? null;
                    if ($badToken) {
                        $this->deviceService->delete_by_token($badToken);
                        $invalidRemoved += 1;
                    }
                }
            }
        }

        return ['sent' => $sent, 'invalid_removed' => $invalidRemoved];
    }

    private function sanitize_tokens(array $tokens): array
    {
        $expo = array_values(array_filter(array_unique($tokens), static function ($token) {
            return is_string($token) && strpos($token, 'ExponentPushToken[') === 0;
        }));
        return $expo;
    }

    private function should_send_by_preferences(array $prefs, array $payload): bool
    {
        if (empty($prefs['push_enabled'])) {
            return false;
        }
        $type = (string) ($payload['type'] ?? 'general');
        if ($type === 'breaking' && empty($prefs['breaking_news'])) {
            return false;
        }
        if ($type === 'general' && array_key_exists('push_all_articles', $prefs) && !$prefs['push_all_articles']) {
            return false;
        }
        if ($type === 'cote_ivoire' && array_key_exists('push_cote_ivoire', $prefs) && !$prefs['push_cote_ivoire']) {
            return false;
        }
        // Future: followed_categories, alert_types
        return true;
    }

    public static function format_breaking_body(string $plain): string
    {
        return self::truncate_push_body_plain($plain, self::PUSH_BODY_MAX_CHARS);
    }

    private static function truncate_push_body_plain(string $plain, int $maxChars): string
    {
        $plain = self::normalize_push_text($plain);
        if ($plain === '') {
            return '';
        }
        if (mb_strlen($plain) <= $maxChars) {
            return $plain;
        }
        $slice = mb_substr($plain, 0, $maxChars);
        $lastSpace = mb_strrpos($slice, ' ');
        if ($lastSpace !== false && $lastSpace > 40) {
            $slice = mb_substr($slice, 0, $lastSpace);
        }
        $slice = rtrim($slice, ".,;:\t\n ");
        return $slice . '…';
    }

    private static function normalize_push_text(string $value): string
    {
        $decoded = html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $decoded = wp_specialchars_decode($decoded, ENT_QUOTES);
        $decoded = wp_check_invalid_utf8($decoded, true);
        return trim(preg_replace('/\s+/u', ' ', (string) $decoded) ?? '');
    }

    /**
     * Si pas d’image à la une : première balise &lt;img&gt; du contenu (souvent rédactionnel vs Europe 24 avec à la une systématique).
     */
    private static function extract_first_upload_image_from_post_content(\WP_Post $post): string
    {
        $html = (string) $post->post_content;
        if ($html === '') {
            return '';
        }
        if (!preg_match('/<img[^>]+src=["\']([^"\']+)["\'][^>]*>/i', $html, $m)) {
            return '';
        }
        $u = esc_url_raw($m[1]);
        if (!is_string($u) || $u === '' || (stripos($u, 'http://') !== 0 && stripos($u, 'https://') !== 0)) {
            return '';
        }
        $out = self::normalize_push_image_url($u);
        return $out;
    }

    /**
     * Image à la une depuis un post REST WordPress (_embed=1), toutes origines (Europe Actu, Sport+, etc.).
     *
     * @param array<string, mixed> $post
     */
    public static function featured_image_url_from_rest_embed(array $post): string
    {
        $embedded = $post['_embedded'] ?? null;
        if (!is_array($embedded)) {
            return '';
        }
        $fm = $embedded['wp:featuredmedia'][0] ?? null;
        if (!is_array($fm)) {
            return '';
        }
        $candidates = [];
        $sizes = $fm['media_details']['sizes'] ?? null;
        if (is_array($sizes)) {
            foreach (['medium_large', 'large', 'full', 'medium', 'thumbnail'] as $key) {
                if (!empty($sizes[$key]['source_url']) && is_string($sizes[$key]['source_url'])) {
                    $candidates[] = $sizes[$key]['source_url'];
                }
            }
        }
        if (!empty($fm['source_url']) && is_string($fm['source_url'])) {
            $candidates[] = $fm['source_url'];
        }
        $baseLink = isset($post['link']) ? (string) $post['link'] : '';
        $baseParts = $baseLink !== '' ? wp_parse_url($baseLink) : null;
        $origin = '';
        if (is_array($baseParts) && !empty($baseParts['scheme']) && !empty($baseParts['host'])) {
            $origin = $baseParts['scheme'] . '://' . $baseParts['host'];
        }
        foreach ($candidates as $cand) {
            $cand = trim((string) $cand);
            if ($cand === '') {
                continue;
            }
            if ($cand[0] === '/' && $origin !== '') {
                $cand = $origin . $cand;
            }
            $n = self::normalize_push_image_url($cand);
            if ($n !== '') {
                return $n;
            }
        }

        return '';
    }

    /**
     * Push rich images require HTTPS. WordPress often stores media as http:// even on HTTPS sites.
     */
    public static function normalize_push_image_url(string $url): string
    {
        $u = esc_url_raw($url);
        if ($u === '') {
            return '';
        }
        if (function_exists('set_url_scheme')) {
            $u = set_url_scheme($u, 'https');
        } elseif (stripos($u, 'http://') === 0) {
            $u = 'https://' . substr($u, 7);
        }
        if (stripos($u, 'https://') !== 0) {
            return '';
        }
        return $u;
    }
}

