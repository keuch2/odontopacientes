<?php

namespace App\Support;

use App\Models\Setting;
use Illuminate\Support\Facades\Crypt;

/**
 * Servidor SMTP configurado desde el web-admin. La contraseña se guarda
 * cifrada con APP_KEY. Si no hay servidor guardado se usan las variables
 * MAIL_* del .env.
 */
class MailSettings
{
    public const KEYS = [
        'mail.host',
        'mail.port',
        'mail.encryption',
        'mail.username',
        'mail.password',
        'mail.from_address',
        'mail.from_name',
    ];

    /**
     * Valores guardados, con la contraseña descifrada. Vacío si no hay host.
     *
     * @return array<string, mixed>
     */
    public static function stored(): array
    {
        try {
            $values = Setting::many(self::KEYS);
        } catch (\Throwable) {
            return [];
        }

        if (empty($values['mail.host'])) {
            return [];
        }

        $password = null;
        if (! empty($values['mail.password'])) {
            try {
                $password = Crypt::decryptString($values['mail.password']);
            } catch (\Throwable $exception) {
                report($exception);
            }
        }

        return [
            'host' => $values['mail.host'],
            'port' => (int) ($values['mail.port'] ?? 465),
            'encryption' => $values['mail.encryption'] ?? 'ssl',
            'username' => $values['mail.username'] ?? null,
            'password' => $password,
            'from_address' => $values['mail.from_address'] ?? null,
            'from_name' => $values['mail.from_name'] ?? null,
        ];
    }

    /**
     * Aplica la configuración guardada al mailer de Laravel.
     */
    public static function apply(): void
    {
        $settings = self::stored();
        if ($settings === []) {
            return;
        }

        config([
            'mail.default' => 'smtp',
            'mail.mailers.smtp' => [
                'transport' => 'smtp',
                // ssl = conexión cifrada desde el inicio (puerto 465); tls/none = STARTTLS si el servidor lo ofrece.
                'scheme' => $settings['encryption'] === 'ssl' ? 'smtps' : 'smtp',
                'host' => $settings['host'],
                'port' => $settings['port'],
                'username' => $settings['username'],
                'password' => $settings['password'],
                'timeout' => 20,
                'local_domain' => parse_url((string) config('app.url'), PHP_URL_HOST) ?: null,
            ],
        ]);

        if (! empty($settings['from_address'])) {
            config(['mail.from.address' => $settings['from_address']]);
        }
        if (! empty($settings['from_name'])) {
            config(['mail.from.name' => $settings['from_name']]);
        }

        if (app()->resolved('mail.manager')) {
            app('mail.manager')->purge('smtp');
        }
    }
}
