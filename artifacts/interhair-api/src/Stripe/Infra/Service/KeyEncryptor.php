<?php

declare(strict_types=1);

namespace Interhair\Stripe\Infra\Service;

use RuntimeException;

final class KeyEncryptor
{
    private const CIPHER = 'AES-256-CBC';
    private const IV_LEN = 16;

    private string $encryptionKey;

    public function __construct(string $appSecret)
    {
        // Derive a 32-byte key from the app secret using SHA-256
        $this->encryptionKey = hash('sha256', $appSecret, true);
    }

    public function encrypt(string $plaintext): string
    {
        if (trim($plaintext) === '') return '';

        $iv         = random_bytes(self::IV_LEN);
        $ciphertext = openssl_encrypt($plaintext, self::CIPHER, $this->encryptionKey, OPENSSL_RAW_DATA, $iv);

        if ($ciphertext === false) {
            throw new RuntimeException('Falha ao encriptar dado sensível.');
        }

        return base64_encode($iv . $ciphertext);
    }

    public function decrypt(string $encoded): string
    {
        if (trim($encoded) === '') return '';

        $raw = base64_decode($encoded, strict: true);

        if ($raw === false || strlen($raw) < self::IV_LEN) {
            return '';
        }

        $iv         = substr($raw, 0, self::IV_LEN);
        $ciphertext = substr($raw, self::IV_LEN);

        $plaintext = openssl_decrypt($ciphertext, self::CIPHER, $this->encryptionKey, OPENSSL_RAW_DATA, $iv);

        return $plaintext === false ? '' : $plaintext;
    }
}
