<?php
declare(strict_types=1);

function reminderConfig(string $path): array {
    $settings = is_readable($path) ? require $path : [];
    foreach (['service_id', 'template_id', 'public_key'] as $name) {
        if (!is_string($settings[$name] ?? null) || trim($settings[$name]) === '') {
            fail(503, 'Complete the EmailJS reminder settings on the server first.');
        }
    }
    return $settings;
}

function sendEventReminder(array $config, array $event): array {
    $url = 'https://api.emailjs.com/api/v1.0/email/send';
    $payload = [
        'service_id' => trim($config['service_id']),
        'template_id' => trim($config['template_id']),
        'user_id' => trim($config['public_key']),
        'template_params' => $event,
    ];
    $privateKey = trim($config['private_key'] ?? '');
    if ($privateKey !== '') $payload['accessToken'] = $privateKey;
    $json = json_encode($payload, JSON_THROW_ON_ERROR);

    if (function_exists('curl_init')) {
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => $json,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 4,
            CURLOPT_TIMEOUT => 9,
        ]);
        $response = curl_exec($curl);
        $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    } elseif (ini_get('allow_url_fopen') && in_array('https', stream_get_wrappers(), true)) {
        $context = stream_context_create(['http' => [
            'method' => 'POST', 'header' => "Content-Type: application/json\r\n",
            'content' => $json, 'timeout' => 9, 'follow_location' => 0, 'ignore_errors' => true,
        ]]);
        $response = @file_get_contents($url, false, $context);
        $headers = function_exists('http_get_last_response_headers') ? http_get_last_response_headers() : ($http_response_header ?? []);
        preg_match('/^HTTP\/\S+ (\d{3})/', $headers[0] ?? '', $match);
        $status = (int) ($match[1] ?? 0);
    } else {
        fail(503, 'Reminder email requires PHP cURL or HTTPS streams on this server.');
    }

    if ($status === 200 && is_string($response) && trim($response) === 'OK') {
        return [200, ['accepted' => true]];
    }
    error_log('ROSE event reminder: EmailJS response status ' . $status);
    if ($status === 429) return [429, ['error' => 'EmailJS is limiting requests. Wait a moment and try again.']];
    if ($status >= 400 && $status < 500 && $status !== 408) {
        return [502, ['error' => 'EmailJS rejected the reminder. Check the service, template, keys and non-browser setting.']];
    }
    return [504, ['error' => 'EmailJS did not confirm the send. Check the team inbox and EmailJS history before reopening this event to send again.']];
}
