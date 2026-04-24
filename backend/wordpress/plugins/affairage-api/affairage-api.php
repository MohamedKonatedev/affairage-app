<?php
/**
 * Plugin Name: AFFAIRAGE API
 * Description: Custom REST API layer for AFFAIRAGE mobile app.
 * Version: 0.1.0
 * Author: AFFAIRAGE
 */

if (!defined('ABSPATH')) {
    exit;
}

define('AFFAIRAGE_API_VERSION', '0.1.0');
define('AFFAIRAGE_API_PLUGIN_FILE', __FILE__);
define('AFFAIRAGE_API_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('AFFAIRAGE_API_NAMESPACE', 'affairage/v1');

require_once AFFAIRAGE_API_PLUGIN_DIR . 'includes/class-affairage-api-plugin.php';

add_action('plugins_loaded', static function () {
    \Affairage\Api\Plugin::boot();
});

register_activation_hook(__FILE__, ['Affairage\Api\Plugin', 'activate']);
register_deactivation_hook(__FILE__, ['Affairage\Api\Plugin', 'deactivate']);

