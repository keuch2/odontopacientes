<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Support\MailSettings;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Mail;

/**
 * Servidor de correo (SMTP) editable por administradores desde el web-admin.
 * La contraseña nunca se devuelve: solo se informa si está guardada.
 */
class MailSettingsController extends Controller
{
    public function show()
    {
        $stored = MailSettings::stored();

        return response()->json(['data' => [
            'host' => $stored['host'] ?? '',
            'port' => $stored['port'] ?? 465,
            'encryption' => $stored['encryption'] ?? 'ssl',
            'username' => $stored['username'] ?? '',
            'from_address' => $stored['from_address'] ?? '',
            'from_name' => $stored['from_name'] ?? 'OdontoPacientes',
            'password_set' => ! empty($stored['password']),
            'configured' => $stored !== [],
        ]]);
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'host' => 'required|string|max:255',
            'port' => 'required|integer|min:1|max:65535',
            'encryption' => 'required|in:ssl,tls,none',
            'username' => 'nullable|string|max:255',
            // Vacío conserva la contraseña guardada.
            'password' => 'nullable|string|max:255',
            'from_address' => 'required|email|max:255',
            'from_name' => 'nullable|string|max:255',
        ]);

        foreach (['host', 'port', 'encryption', 'username', 'from_address', 'from_name'] as $field) {
            $value = $validated[$field] ?? null;
            Setting::put('mail.'.$field, $value === null ? null : trim((string) $value));
        }

        if (($validated['password'] ?? '') !== '') {
            Setting::put('mail.password', Crypt::encryptString($validated['password']));
        }

        MailSettings::apply();

        return $this->show();
    }

    public function test(Request $request)
    {
        $validated = $request->validate(['to' => 'required|email']);

        if (MailSettings::stored() === []) {
            return response()->json(['message' => 'Primero guarda la configuración del servidor de correo.'], 422);
        }

        MailSettings::apply();

        try {
            Mail::raw(
                'Este es un correo de prueba de OdontoPacientes. Si lo recibiste, la configuración SMTP funciona.',
                fn ($message) => $message->to($validated['to'])->subject('Prueba de correo - OdontoPacientes')
            );
        } catch (\Throwable $exception) {
            report($exception);

            return response()->json([
                'message' => 'No se pudo enviar el correo de prueba.',
                'detail' => mb_substr($exception->getMessage(), 0, 300),
            ], 422);
        }

        return response()->json(['message' => 'Correo de prueba enviado a '.$validated['to'].'.']);
    }
}
