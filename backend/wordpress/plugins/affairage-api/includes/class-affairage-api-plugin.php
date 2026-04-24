<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/helpers/class-affairage-api-response.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/helpers/class-affairage-api-validator.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-token-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-user-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-session-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-favorite-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-preference-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-device-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-profile-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-push-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-remote-feed-poll-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-history-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-newsletter-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-mail-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-analytics-view-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-editor-selection-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/services/class-affairage-api-content-service.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/controllers/class-affairage-api-auth-controller.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/controllers/class-affairage-api-user-data-controller.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/controllers/class-affairage-api-profile-controller.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/controllers/class-affairage-api-session-controller.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/controllers/class-affairage-api-push-controller.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/controllers/class-affairage-api-content-controller.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/routes/class-affairage-api-auth-routes.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/routes/class-affairage-api-user-data-routes.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/routes/class-affairage-api-profile-routes.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/routes/class-affairage-api-session-routes.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/routes/class-affairage-api-push-routes.php';
require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/routes/class-affairage-api-content-routes.php';

final class Plugin
{
    /** @var int[] */
    private static $affairage_pending_breaking_post_ids = [];

    /** @var bool */
    private static $affairage_breaking_push_shutdown_hooked = false;

    public static function boot(): void
    {
        add_action('init', [self::class, 'maybe_run_schema_migrations'], 5);
        add_action('rest_api_init', [self::class, 'register_routes']);
        add_action('init', [self::class, 'handle_app_deeplink_bridge']);
        add_action('transition_post_status', [self::class, 'on_transition_post_status'], 10, 3);
        add_filter('cron_schedules', [self::class, 'register_cron_intervals']);
        add_action('init', [self::class, 'maybe_schedule_remote_feed_poll'], 30);
        add_action('affairage_api_poll_remote_feeds', [self::class, 'poll_remote_feeds']);
    }

    public static function activate(): void
    {
        self::install_all_tables();
        update_option('affairage_api_schema_version', AFFAIRAGE_API_VERSION);
        self::schedule_remote_feed_poll_if_needed();
    }

    private static function install_all_tables(): void
    {
        Session_Service::install_table();
        Favorite_Service::install_table();
        Preference_Service::install_table();
        Device_Service::install_table();
        History_Service::install_table();
        Newsletter_Service::install_table();
        Analytics_View_Service::install_table();
        Editor_Selection_Service::install_table();
    }

    public static function maybe_run_schema_migrations(): void
    {
        $current = (string) get_option('affairage_api_schema_version', '');
        if ($current === AFFAIRAGE_API_VERSION) {
            return;
        }
        self::install_all_tables();
        update_option('affairage_api_schema_version', AFFAIRAGE_API_VERSION);
    }

    public static function deactivate(): void
    {
        $timestamp = wp_next_scheduled('affairage_api_poll_remote_feeds');
        if ($timestamp) {
            wp_unschedule_event($timestamp, 'affairage_api_poll_remote_feeds');
        }
    }

    /**
     * @param array<string, array{interval: int, display: string}> $schedules
     * @return array<string, array{interval: int, display: string}>
     */
    public static function register_cron_intervals(array $schedules): array
    {
        $schedules['affairage_every_10_min'] = [
            'interval' => 600,
            'display' => 'AFFAIRAGE API — remote feeds (10 min)',
        ];
        return $schedules;
    }

    public static function maybe_schedule_remote_feed_poll(): void
    {
        self::schedule_remote_feed_poll_if_needed();
    }

    private static function schedule_remote_feed_poll_if_needed(): void
    {
        if (wp_next_scheduled('affairage_api_poll_remote_feeds')) {
            return;
        }
        wp_schedule_event(time() + 120, 'affairage_every_10_min', 'affairage_api_poll_remote_feeds');
    }

    public static function poll_remote_feeds(): void
    {
        $enabled = !defined('AFFAIRAGE_API_REMOTE_FEED_POLL') || AFFAIRAGE_API_REMOTE_FEED_POLL;
        if (!$enabled) {
            return;
        }
        (new Remote_Feed_Poll_Service())->poll();
    }

    public static function register_routes(): void
    {
        $mailService = new Mail_Service();
        $tokenService = new Token_Service();
        $userService = new User_Service($mailService);
        $sessionService = new Session_Service();
        $deviceService = new Device_Service();
        $authController = new Auth_Controller($tokenService, $userService, $sessionService, $deviceService, $mailService);
        $authRoutes = new Auth_Routes($authController);
        $authRoutes->register();

        $favoriteService = new Favorite_Service();
        $preferenceService = new Preference_Service();
        $historyService = new History_Service();
        $newsletterService = new Newsletter_Service($mailService);
        $userDataController = new User_Data_Controller(
            $tokenService,
            $sessionService,
            $favoriteService,
            $preferenceService,
            $deviceService,
            $historyService,
            $newsletterService
        );
        $userDataRoutes = new User_Data_Routes($userDataController);
        $userDataRoutes->register();

        $profileService = new Profile_Service();
        $profileController = new Profile_Controller($tokenService, $sessionService, $profileService, $userService);
        $profileRoutes = new Profile_Routes($profileController);
        $profileRoutes->register();

        $sessionController = new Session_Controller($tokenService, $sessionService);
        $sessionRoutes = new Session_Routes($sessionController);
        $sessionRoutes->register();

        $pushService = new Push_Service($deviceService, $preferenceService);
        $pushController = new Push_Controller($tokenService, $sessionService, $pushService);
        $pushRoutes = new Push_Routes($pushController);
        $pushRoutes->register();

        $analyticsService = new Analytics_View_Service();
        $selectionService = new Editor_Selection_Service();
        $contentService = new Content_Service();
        $contentController = new Content_Controller($analyticsService, $selectionService, $contentService);
        $contentRoutes = new Content_Routes($contentController);
        $contentRoutes->register();
    }

    public static function on_transition_post_status(string $newStatus, string $oldStatus, $post): void
    {
        if ($newStatus !== 'publish' || $oldStatus === 'publish') {
            return;
        }
        if (!($post instanceof \WP_Post)) {
            return;
        }
        if ($post->post_type !== 'post') {
            return;
        }

        $enabled = !defined('AFFAIRAGE_API_PUSH_ON_PUBLISH') || AFFAIRAGE_API_PUSH_ON_PUBLISH;
        if (!$enabled) {
            return;
        }

        // Envoyer le push en fin de requête : l’image à la une (meta _thumbnail_id) est souvent
        // enregistrée après transition_post_status (Gutenberg), sinon get_post_thumbnail_id
        // est vide et l’iOS n’a pas d’URL image dans le payload.
        self::$affairage_pending_breaking_post_ids[] = (int) $post->ID;
        if (!self::$affairage_breaking_push_shutdown_hooked) {
            add_action('shutdown', [self::class, 'send_pending_breaking_on_shutdown'], 1);
            self::$affairage_breaking_push_shutdown_hooked = true;
        }
    }

    public static function send_pending_breaking_on_shutdown(): void
    {
        self::$affairage_breaking_push_shutdown_hooked = false;
        $ids = array_values(array_unique(array_map('absint', self::$affairage_pending_breaking_post_ids)));
        self::$affairage_pending_breaking_post_ids = [];
        if ($ids === []) {
            return;
        }

        $deviceService = new Device_Service();
        $preferenceService = new Preference_Service();
        $pushService = new Push_Service($deviceService, $preferenceService);
        foreach ($ids as $id) {
            if ($id < 1) {
                continue;
            }
            $p = get_post($id);
            if (!($p instanceof \WP_Post) || $p->post_status !== 'publish' || $p->post_type !== 'post') {
                continue;
            }
            $pushService->send_breaking_news_for_post($p);
        }
    }

    public static function handle_app_deeplink_bridge(): void
    {
        $action = isset($_GET['affairage_action']) ? sanitize_text_field((string) $_GET['affairage_action']) : '';
        if ($action === '') {
            return;
        }

        if ($action === 'verify_email') {
            $uid = isset($_GET['uid']) ? sanitize_text_field((string) $_GET['uid']) : '';
            $token = isset($_GET['token']) ? sanitize_text_field((string) $_GET['token']) : '';
            if ($uid === '' || $token === '') {
                return;
            }
            $target = 'affairageapp://auth/verify-email?uid=' . rawurlencode($uid) . '&token=' . rawurlencode($token);
            wp_redirect($target, 302);
            exit;
        }

        if ($action === 'reset_password') {
            $login = isset($_GET['login']) ? sanitize_text_field((string) $_GET['login']) : '';
            $key = isset($_GET['key']) ? sanitize_text_field((string) $_GET['key']) : '';
            if ($login === '' || $key === '') {
                return;
            }
            $target = 'affairageapp://auth/reset-password?login=' . rawurlencode($login) . '&key=' . rawurlencode($key);
            wp_redirect($target, 302);
            exit;
        }
    }
}

