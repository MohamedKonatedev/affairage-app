<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class User_Service
{
    private Mail_Service $mailService;

    public function __construct(Mail_Service $mailService)
    {
        $this->mailService = $mailService;
    }

    public function register(string $email, string $password, string $displayName): int
    {
        $email = sanitize_email($email);
        $displayName = sanitize_text_field($displayName);

        if (email_exists($email)) {
            throw new \RuntimeException('email_exists');
        }

        $username = $this->username_from_email($email);
        if (username_exists($username)) {
            $username = $username . '_' . wp_generate_password(4, false, false);
        }

        $userId = wp_create_user($username, $password, $email);
        if (is_wp_error($userId)) {
            throw new \RuntimeException('register_failed');
        }

        wp_update_user([
            'ID' => $userId,
            'display_name' => $displayName ?: $username,
        ]);

        update_user_meta($userId, 'affairage_email_verified', '0');
        $this->issue_email_verification((int) $userId, $email, $displayName ?: $username);
        $this->notify_new_registration($email, $displayName ?: $username);

        return (int) $userId;
    }

    public function authenticate(string $email, string $password): int
    {
        $email = sanitize_email($email);
        $user = get_user_by('email', $email);
        if (!$user || !wp_check_password($password, $user->user_pass, $user->ID)) {
            throw new \RuntimeException('invalid_credentials');
        }
        $verified = get_user_meta((int) $user->ID, 'affairage_email_verified', true);
        if ($verified !== '1') {
            throw new \RuntimeException('email_not_verified');
        }
        return (int) $user->ID;
    }

    public function profile(int $userId): array
    {
        $user = get_user_by('id', $userId);
        if (!$user) {
            throw new \RuntimeException('user_not_found');
        }
        return [
            'id' => (int) $user->ID,
            'email' => (string) $user->user_email,
            'display_name' => (string) $user->display_name,
            'avatar_url' => (string) get_user_meta((int) $user->ID, 'affairage_avatar_url', true),
            'email_verified' => get_user_meta((int) $user->ID, 'affairage_email_verified', true) === '1',
        ];
    }

    public function forgot_password(string $email): void
    {
        $email = sanitize_email($email);
        $user = get_user_by('email', $email);
        if (!$user) {
            return;
        }
        $key = get_password_reset_key($user);
        if (is_wp_error($key)) {
            error_log('[AFFAIRAGE][MAIL] Could not generate password reset key for ' . $email);
            return;
        }
        $url = add_query_arg(
            [
                'affairage_action' => 'reset_password',
                'login' => (string) $user->user_login,
                'key' => $key,
            ],
            home_url('/')
        );
        $html = $this->mailService->render_brand_template(
            'Réinitialiser votre mot de passe',
            'Vous avez demandé la réinitialisation de votre mot de passe AFFAIRAGE.',
            $url,
            'Réinitialiser le mot de passe'
        );
        $ok = $this->mailService->send_html($email, 'Réinitialisation de mot de passe AFFAIRAGE', $html, ['type' => 'forgot-password']);
        if (!$ok) {
            error_log('[AFFAIRAGE][MAIL] Password reset email failed for ' . $email);
        }
    }

    public function resend_verification(string $email): void
    {
        $email = sanitize_email($email);
        $user = get_user_by('email', $email);
        if (!$user) return;
        $verified = get_user_meta((int) $user->ID, 'affairage_email_verified', true);
        if ($verified === '1') return;
        $this->issue_email_verification((int) $user->ID, $email, (string) $user->display_name);
    }

    public function verify_email(int $userId, string $token): bool
    {
        $storedHash = (string) get_user_meta($userId, 'affairage_email_verify_hash', true);
        $expiresAt = (int) get_user_meta($userId, 'affairage_email_verify_expires', true);
        if (!$storedHash || !$expiresAt || time() > $expiresAt) {
            return false;
        }
        $hash = hash_hmac('sha256', $token, wp_salt('auth'));
        if (!hash_equals($storedHash, $hash)) {
            return false;
        }
        update_user_meta($userId, 'affairage_email_verified', '1');
        delete_user_meta($userId, 'affairage_email_verify_hash');
        delete_user_meta($userId, 'affairage_email_verify_expires');
        $this->send_account_verified_notice($userId);
        return true;
    }

    public function delete_account(int $userId): void
    {
        global $wpdb;
        $tables = [
            $wpdb->prefix . 'affairage_user_sessions',
            $wpdb->prefix . 'affairage_user_devices',
            $wpdb->prefix . 'affairage_user_favorites',
            $wpdb->prefix . 'affairage_user_preferences',
            $wpdb->prefix . 'affairage_user_history',
        ];
        foreach ($tables as $table) {
            $wpdb->query($wpdb->prepare("DELETE FROM {$table} WHERE user_id = %d", $userId));
        }
        require_once ABSPATH . 'wp-admin/includes/user.php';
        wp_delete_user($userId);
    }

    public function reset_password_with_key(string $login, string $key, string $newPassword): bool
    {
        $sanitizedLogin = sanitize_user($login, true);
        if ($sanitizedLogin === '' || $key === '' || strlen($newPassword) < 6) {
            return false;
        }
        $user = check_password_reset_key($key, $sanitizedLogin);
        if (is_wp_error($user) || !$user) {
            return false;
        }
        reset_password($user, $newPassword);
        $this->send_password_changed_notice((int) $user->ID);
        return true;
    }

    public function send_password_changed_notice(int $userId): void
    {
        $user = get_user_by('id', $userId);
        if (!$user || empty($user->user_email)) {
            return;
        }
        $displayName = (string) $user->display_name;
        $html = $this->mailService->render_brand_template(
            'Mot de passe modifié',
            'Bonjour ' . esc_html($displayName ?: 'cher lecteur') . ', votre mot de passe AFFAIRAGE vient d’être modifié avec succès.<br/>'
                . 'Si vous n’êtes pas à l’origine de cette action, réinitialisez immédiatement votre mot de passe.'
        );
        $ok = $this->mailService->send_html(
            (string) $user->user_email,
            'Votre mot de passe AFFAIRAGE a été modifié',
            $html,
            ['type' => 'password-changed']
        );
        if (!$ok) {
            error_log('[AFFAIRAGE][MAIL] Password changed notification failed for user ' . $userId);
        }
    }

    private function issue_email_verification(int $userId, string $email, string $displayName): void
    {
        $token = wp_generate_password(48, false, false);
        $hash = hash_hmac('sha256', $token, wp_salt('auth'));
        $expires = time() + 60 * 60 * 24;
        update_user_meta($userId, 'affairage_email_verify_hash', $hash);
        update_user_meta($userId, 'affairage_email_verify_expires', (string) $expires);

        $url = add_query_arg(
            [
                'affairage_action' => 'verify_email',
                'uid' => (string) $userId,
                'token' => $token,
            ],
            home_url('/')
        );

        $subject = 'Activez votre compte AFFAIRAGE';
        $html = $this->mailService->render_brand_template(
            'Bienvenue sur AFFAIRAGE',
            'Bonjour ' . esc_html($displayName) . ', confirmez votre email pour activer votre compte. Ce lien expire dans 24h.',
            $url,
            'Valider mon email'
        );
        $ok = $this->mailService->send_html(
            $email,
            $subject,
            $html,
            ['type' => 'verify-account']
        );
        if (!$ok) {
            error_log('[AFFAIRAGE][MAIL] Verification email failed for user ' . $userId);
        }
    }

    private function notify_new_registration(string $email, string $displayName): void
    {
        $subject = '[AFFAIRAGE] Nouvelle inscription';
        $html = $this->mailService->render_brand_template(
            'Nouvelle inscription',
            'Nouvelle inscription utilisateur.<br/>Nom: ' . esc_html($displayName) . '<br/>Email: ' . esc_html($email)
        );
        $ok = $this->mailService->send_html(
            'inscription@affairage.ci',
            $subject,
            $html,
            ['type' => 'admin-new-registration']
        );
        if (!$ok) {
            error_log('[AFFAIRAGE][MAIL] Admin registration notification failed.');
        }
    }

    private function username_from_email(string $email): string
    {
        $left = explode('@', $email)[0] ?? 'user';
        return sanitize_user($left ?: 'user', true);
    }

    private function send_account_verified_notice(int $userId): void
    {
        $user = get_user_by('id', $userId);
        if (!$user || empty($user->user_email)) {
            return;
        }
        $displayName = (string) $user->display_name;
        $html = $this->mailService->render_brand_template(
            'Compte validé avec succès',
            'Bonjour ' . esc_html($displayName ?: 'cher lecteur') . ', votre compte AFFAIRAGE est maintenant validé.<br/>'
                . 'Vous pouvez accéder à toutes les fonctionnalités premium de l’application.'
        );
        $ok = $this->mailService->send_html(
            (string) $user->user_email,
            'Votre compte AFFAIRAGE est validé',
            $html,
            ['type' => 'account-verified']
        );
        if (!$ok) {
            error_log('[AFFAIRAGE][MAIL] Account verified notification failed for user ' . $userId);
        }
    }
}

