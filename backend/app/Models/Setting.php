<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Configuración del sistema editable desde el web-admin (clave/valor).
 */
class Setting extends Model
{
    protected $fillable = ['key', 'value'];

    /**
     * @param  array<int, string>  $keys
     * @return array<string, string|null>
     */
    public static function many(array $keys): array
    {
        return static::whereIn('key', $keys)->pluck('value', 'key')->all();
    }

    public static function put(string $key, ?string $value): void
    {
        static::updateOrCreate(['key' => $key], ['value' => $value]);
    }
}
