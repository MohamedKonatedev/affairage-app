<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Polls remote WordPress REST feeds (Europe Actu, Sport +) and sends breaking pushes
 * when a newer post ID is detected, or when the latest post’s title changes to include « urgent »
 * (même ID : édition du titre sur le dernier article, sans nouveau numéro de post).
 * First successful poll seeds the last-seen ID without notifying.
 */
final class Remote_Feed_Poll_Service
{
    private const OPTION_PREFIX = 'affairage_remote_last_post_';

    private const OPTION_TITLE_PREFIX = 'affairage_remote_last_title_';

    /** Aligné sur l’app : `/\burgent\b/i`. */
    private static function title_has_urgent_word(string $title): bool
    {
        return (bool) preg_match('/\burgent\b/ui', $title);
    }

    public function poll(): void
    {
        $sources = [
            [
                'sourceId' => 'europeactu',
                'sourceName' => 'Europe Actu',
                'restUrl' => 'https://www.europeactu.com/wp-json/wp/v2/posts',
            ],
            [
                'sourceId' => 'sportplus',
                'sourceName' => 'Sport + Inter',
                'restUrl' => 'https://sportplusinter.fr/wp-json/wp/v2/posts',
            ],
        ];

        $deviceService = new Device_Service();
        $preferenceService = new Preference_Service();
        $pushService = new Push_Service($deviceService, $preferenceService);

        foreach ($sources as $cfg) {
            $this->poll_source($cfg, $pushService);
        }
    }

    /**
     * @param array{sourceId: string, sourceName: string, restUrl: string} $cfg
     */
    private function poll_source(array $cfg, Push_Service $pushService): void
    {
        $url = $cfg['restUrl'] . '?per_page=1&orderby=date&order=desc&_embed=1';
        $res = wp_remote_get($url, [
            'timeout' => 15,
            'headers' => [
                'Accept' => 'application/json',
            ],
        ]);

        if (is_wp_error($res)) {
            return;
        }

        $code = (int) wp_remote_retrieve_response_code($res);
        if ($code < 200 || $code >= 300) {
            return;
        }

        $items = json_decode((string) wp_remote_retrieve_body($res), true);
        if (!is_array($items) || !isset($items[0]) || !is_array($items[0])) {
            return;
        }

        $post = $items[0];
        $id = (int) ($post['id'] ?? 0);
        if ($id <= 0) {
            return;
        }

        $optKey = self::OPTION_PREFIX . sanitize_key($cfg['sourceId']);
        $titleOptKey = self::OPTION_TITLE_PREFIX . sanitize_key($cfg['sourceId']);
        $last = (int) get_option($optKey, 0);
        $lastTitle = (string) get_option($titleOptKey, '');

        $title = wp_strip_all_tags((string) ($post['title']['rendered'] ?? 'Nouvel article'));

        if ($last === 0) {
            update_option($optKey, $id, false);
            update_option($titleOptKey, $title, false);
            return;
        }

        // Rattrapage : anciennes installs sans option titre (évite une fausse « retouche titre »).
        if ($lastTitle === '' && $id === $last) {
            update_option($titleOptKey, $title, false);
            return;
        }

        if ($id < $last) {
            return;
        }

        $titleChanged = ($title !== $lastTitle);
        $newerPost = ($id > $last);
        $sameLatestPost = ($id === $last);

        if (!$newerPost && !($sameLatestPost && $titleChanged && self::title_has_urgent_word($title))) {
            if ($sameLatestPost && $titleChanged) {
                update_option($titleOptKey, $title, false);
            }
            return;
        }

        $excerpt = wp_strip_all_tags((string) ($post['excerpt']['rendered'] ?? ''));
        $content = wp_strip_all_tags((string) ($post['content']['rendered'] ?? ''));
        $bodySource = $excerpt !== '' ? $excerpt : $content;
        $body = Push_Service::format_breaking_body(
            $bodySource !== '' ? $bodySource : 'Un nouvel article est disponible.'
        );
        $link = esc_url_raw((string) ($post['link'] ?? ''));

        if ($link === '') {
            update_option($optKey, $id, false);
            update_option($titleOptKey, $title, false);
            return;
        }

        $imageUrl = Push_Service::featured_image_url_from_rest_embed($post);

        if (defined('AFFAIRAGE_LOG_PUSH_IMAGE_DIAG') && AFFAIRAGE_LOG_PUSH_IMAGE_DIAG) {
            $rawFeatured = '';
            if (isset($post['_embedded']['wp:featuredmedia'][0]['source_url'])) {
                $rawFeatured = (string) $post['_embedded']['wp:featuredmedia'][0]['source_url'];
            }
            error_log('[affairage_push_image_diag_remote_feed] ' . wp_json_encode([
                'sourceId' => (string) $cfg['sourceId'],
                'postId' => $id,
                'title' => wp_strip_all_tags((string) ($post['title']['rendered'] ?? '')),
                'featured_source_url_raw' => mb_substr($rawFeatured, 0, 300),
                'imageUrl_after_embed_resolve' => mb_substr($imageUrl, 0, 300),
            ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
        }

        $pushService->send_broadcast([
            'title' => $title,
            'body' => $body,
            'type' => 'breaking',
            'postId' => $id,
            'url' => $link,
            'sourceId' => (string) $cfg['sourceId'],
            'sourceName' => (string) $cfg['sourceName'],
            'category' => '',
            'imageUrl' => $imageUrl,
        ]);

        update_option($optKey, $id, false);
        update_option($titleOptKey, $title, false);
    }
}
