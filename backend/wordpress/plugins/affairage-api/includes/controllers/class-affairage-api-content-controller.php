<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Content_Controller
{
    private Analytics_View_Service $analyticsService;
    private Editor_Selection_Service $selectionService;
    private Content_Service $contentService;

    public function __construct(
        Analytics_View_Service $analyticsService,
        Editor_Selection_Service $selectionService,
        Content_Service $contentService
    ) {
        $this->analyticsService = $analyticsService;
        $this->selectionService = $selectionService;
        $this->contentService = $contentService;
    }

    public function record_view(\WP_REST_Request $request)
    {
        $articleId = trim((string) $request->get_param('article_id'));
        $sourceId = trim((string) $request->get_param('source_id'));
        if ($articleId === '' || $sourceId === '') {
            return Response::error('invalid_payload', 'article_id and source_id are required.', 400);
        }
        if (!$this->analyticsService->allow_request_rate($request)) {
            return Response::error('rate_limited', 'Too many requests. Slow down.', 429);
        }

        $articleId = sanitize_text_field($articleId);
        $sourceId = sanitize_key($sourceId);
        $counted = false;
        if ($this->analyticsService->should_count_view($request, $articleId, $sourceId)) {
            $this->analyticsService->record_view($articleId, $sourceId);
            $counted = true;
        }

        return Response::ok([
            'ok' => true,
            'counted' => $counted,
            'article_id' => $articleId,
            'source_id' => $sourceId,
        ]);
    }

    public function get_most_read(\WP_REST_Request $request)
    {
        $period = strtolower(trim((string) $request->get_param('period')));
        if ($period !== '24h' && $period !== '7d') {
            $period = '24h';
        }
        $sourceId = trim((string) $request->get_param('source_id'));
        $limit = (int) $request->get_param('limit');
        if ($limit < 1) {
            $limit = 20;
        }

        $rows = $this->analyticsService->get_most_read(
            $period,
            $limit,
            $sourceId !== '' ? sanitize_key($sourceId) : null
        );
        $items = $this->contentService->hydrate_items($rows);

        return Response::ok([
            'period' => $period,
            'source_id' => $sourceId !== '' ? sanitize_key($sourceId) : null,
            'items' => $items,
        ]);
    }

    public function get_editor_selection(\WP_REST_Request $request)
    {
        $limit = (int) $request->get_param('limit');
        if ($limit < 1) {
            $limit = 10;
        }
        $today = gmdate('Y-m-d');
        $rows = $this->selectionService->get_selection_for_date($today, $limit);
        $isFallback = false;
        if ($rows === []) {
            $rows = $this->selectionService->get_recent_with_image_fallback($limit);
            $isFallback = true;
        }

        return Response::ok([
            'selection_date' => $today,
            'fallback' => $isFallback,
            'items' => $this->contentService->hydrate_items($rows),
        ]);
    }
}

