<?php

return [
    /*
    | IPs (separadas por coma) desde las que se acepta X-Forwarded-For. La URL
    | anterior (codexpy.com/odontopacientes) reenvía a este backend desde el
    | mismo servidor: sin esto, throttle y auditoría verían siempre esa IP.
    */
    'proxies' => env('TRUSTED_PROXIES'),
];
