<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Content_Service
{
    /**
     * @param array<int, array<string, mixed>> $rows
     * @return array<int, array<string, mixed>>
     */
    public function hydrate_items(array $rows): array
    {
        $items = [];
        foreach ($rows as $row) {
            $articleId = isset($row['article_id']) ? (string) $row['article_id'] : '';
            $sourceId = isset($row['source_id']) ? (string) $row['source_id'] : 'affairage';
            $entry = [
                'article_id' => $articleId,
                'source_id' => $sourceId,
            ];

            if (isset($row['views_count'])) {
                $entry['views_count'] = (int) $row['views_count'];
            }
            if (isset($row['last_viewed_at'])) {
                $entry['last_viewed_at'] = (string) $row['last_viewed_at'];
            }
            if (isset($row['position'])) {
                $entry['position'] = (int) $row['position'];
            }
            if (isset($row['selection_date'])) {
                $entry['selection_date'] = (string) $row['selection_date'];
            }

            $entry['article'] = $this->resolve_article($articleId, $sourceId);
            $items[] = $entry;
        }
        return $items;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function resolve_article(string $articleId, string $sourceId): ?array
    {
        if ($sourceId !== 'affairage') {
            return [
                'id' => $articleId,
                'source_id' => $sourceId,
                'title' => null,
                'excerpt' => null,
                'image_url' => null,
                'published_at' => null,
                'permalink' => null,
            ];
        }

        $post = get_post((int) $articleId);
        if (!($post instanceof \WP_Post) || $post->post_status !== 'publish') {
            return null;
        }
        $thumbId = get_post_thumbnail_id((int) $post->ID);
        $imageUrl = $thumbId ? wp_get_attachment_image_url($thumbId, 'large') : null;
        return [
            'id' => (string) $post->ID,
            'source_id' => $sourceId,
            'title' => wp_strip_all_tags((string) get_the_title($post)),
            'excerpt' => wp_strip_all_tags((string) get_the_excerpt($post)),
            'image_url' => $imageUrl ?: null,
            'published_at' => (string) $post->post_date_gmt,
            'permalink' => (string) get_permalink($post),
        ];
    }
}

