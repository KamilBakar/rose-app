<?php
declare(strict_types=1);
require __DIR__ . '/../../src/bootstrap.php';
require __DIR__ . '/../../src/bookings.php';

$staff = currentStaff();
$nurseId = ($staff['role'] ?? null) === 'nurse' ? (int) $staff['id'] : null;
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['reference'])) {
        $reference = strtoupper(field($_GET, 'reference', 40));
        if ($nurseId === null) requireBookingAccess($reference);
        respond(['booking' => findBooking($reference, $nurseId)]);
    }
    if (!$staff) fail(401, 'Sign in with your staff account.');
    respond(['bookings' => bookingRows(null, $nurseId)]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') methodNotAllowed('GET, POST');
$data = body();
$action = $data['action'] ?? 'create';
if ($nurseId !== null && !in_array($action, ['checkIn', 'uncheckIn'], true)) {
    fail(403, 'Nurse accounts can update attendance for assigned events.');
}
switch ($action) {
    case 'create':
    case 'walkIn':
        $walkIn = ($data['action'] ?? '') === 'walkIn';
        $booking = createBooking($data, $walkIn);
        if (!$walkIn) {
            $_SESSION['bookings'][$booking['reference']] = true;
        }
        respond($booking, $booking['created'] ? 201 : 200);

    case 'lookup':
        $reference = strtoupper(field($data, 'reference', 40));
        $name = field($data, 'name', 180);
        $found = query('SELECT reference FROM rose_bookings WHERE reference = ? AND LOWER(participant_name) = LOWER(?)',
            [$reference, $name])->fetchColumn();
        if (!$found) fail(404, 'We couldn’t find a booking with that reference and name.');
        $_SESSION['bookings'][$found] = true;
        respond(['reference' => $found]);

    case 'cancel':
    case 'deleteCancelled':
    case 'uncheckIn':
    case 'checkIn':
        $reference = strtoupper(field($data, 'reference', 40));
        changeBooking($reference, $data['action']);
        if ($data['action'] === 'deleteCancelled') respond(['deleted' => true]);
        respond(['booking' => findBooking($reference, $nurseId)]);

    default:
        fail(422, 'Unknown booking action.');
}
