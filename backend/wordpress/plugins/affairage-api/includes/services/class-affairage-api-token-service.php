<?php

namespace Affairage\Api;

if (!defined('ABSPATH')) {
    exit;
}

final class Token_Service
{
    private const ALG = 'HS256';
    public const ACCESS_TOKEN_TTL = 900; // 15 minutes
    public const REFRESH_TOKEN_TTL = 2592000; // 30 days

    public function issue_access_token(int $userId, int $sessionId): string
    {
        $secret = $this->secret();
        $now = time();
        $payload = [
            'iss' => home_url(),
            'sub' => $userId,
            'sid' => $sessionId,
            'iat' => $now,
            'exp' => $now + self::ACCESS_TOKEN_TTL,
            'typ' => 'access',
        ];

        return $this->encode($payload, $secret);
    }

    public function issue_refresh_token(): string
    {
        return bin2hex(random_bytes(48));
    }

    public function decode_access_token(string $token): array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new \RuntimeException('token_malformed');
        }

        [$headB64, $payloadB64, $sigB64] = $parts;
        $dataToSign = $headB64 . '.' . $payloadB64;
        $expected = $this->base64url_encode(hash_hmac('sha256', $dataToSign, $this->secret(), true));

        if (!hash_equals($expected, $sigB64)) {
            throw new \RuntimeException('token_invalid_signature');
        }

        $payload = json_decode($this->base64url_decode($payloadB64), true);
        if (!is_array($payload)) {
            throw new \RuntimeException('token_invalid_payload');
        }
        if (!isset($payload['exp']) || time() >= (int) $payload['exp']) {
            throw new \RuntimeException('token_expired');
        }

        return $payload;
    }

    private function encode(array $payload, string $secret): string
    {
        $header = ['alg' => self::ALG, 'typ' => 'JWT'];
        $h = $this->base64url_encode(wp_json_encode($header));
        $p = $this->base64url_encode(wp_json_encode($payload));
        $s = $this->base64url_encode(hash_hmac('sha256', $h . '.' . $p, $secret, true));
        return $h . '.' . $p . '.' . $s;
    }

    private function secret(): string
    {
        if (defined('AFFAIRAGE_API_JWT_SECRET') && AFFAIRAGE_API_JWT_SECRET) {
            return (string) AFFAIRAGE_API_JWT_SECRET;
        }
        return wp_salt('auth');
    }

    private function base64url_encode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private function base64url_decode(string $data): string
    {
        $remainder = strlen($data) % 4;
        if ($remainder > 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        return base64_decode(strtr($data, '-_', '+/')) ?: '';
    }
}

