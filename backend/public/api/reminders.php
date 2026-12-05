<?php
declare(strict_types=1);

require __DIR__ . '/../../src/bootstrap.php';
require __DIR__ . '/../../src/reminders.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') methodNotAllowed('POST');
$manager = requireManager();
$data = body();
$slug = field($data, 'eventId', 100);
$requestId = requestKey($data);
$key = $manager['id'] . ':' . $slug . ':' . $requestId;
$attempts = $_SESSION['event_reminders'] ?? [];
if (isset($attempts[$key])) {
    [$status, $result] = $attempts[$key];
    respond($result, $status);
}

$event = query("SELECT title AS event_title, event_date, TIME_FORMAT(start_time, '%H:%i') AS start_time, location
    FROM rose_events WHERE slug = ? AND publication_status = 'published'", [$slug])->fetch();
if (!$event) fail(404, 'Event not found.');
$event['event_date'] = (new DateTimeImmutable($event['event_date']))->format('j F Y');

$config = reminderConfig(__DIR__ . '/../../config/emailjs-reminders.php');
[$status, $result] = sendEventReminder($config, $event);
// A retried click must not send a second email after acceptance or an uncertain response.
// PHP serialises concurrent requests for this staff session.
if (isset($result['accepted']) || $status === 504) {
    $attempts[$key] = [$status, $result];
    $_SESSION['event_reminders'] = array_slice($attempts, -100, null, true);
}
respond($result, $status);
