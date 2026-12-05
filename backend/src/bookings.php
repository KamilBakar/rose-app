<?php
declare(strict_types=1);

function bookingRows(?string $reference = null, ?int $nurseId = null): array {
    $staffContact = $reference === null ? "COALESCE(b.email, '') AS email, " : '';
    $sql = "SELECT {$staffContact}b.reference, e.slug AS eventId, b.participant_name AS name,
                COALESCE(b.phone, '') AS phone, COALESCE(l.referral_code, 'general') AS referral,
                b.status, (a.booking_id IS NOT NULL) AS attended,
                CASE WHEN b.status = 'waiting' THEN (
                    SELECT COUNT(*) FROM rose_bookings w WHERE w.event_id = b.event_id
                    AND w.status = 'waiting' AND w.id <= b.id
                ) END AS position
            FROM rose_bookings b
            JOIN rose_events e ON e.id = b.event_id
            LEFT JOIN rose_community_leaders l ON l.id = b.leader_id
            LEFT JOIN rose_attendance a ON a.booking_id = b.id
            WHERE e.publication_status = 'published'";
    $params = [];
    if ($reference !== null) {
        $sql .= ' AND b.reference = ?';
        $params[] = $reference;
    }
    if ($nurseId !== null) {
        $sql .= " AND b.status = 'confirmed' AND EXISTS (
            SELECT 1 FROM rose_event_nurses n WHERE n.event_id = e.id AND n.nurse_id = ?)";
        $params[] = $nurseId;
    }
    $sql .= ' ORDER BY b.id';
    $rows = query($sql, $params)->fetchAll();
    foreach ($rows as &$row) {
        $row['attended'] = (bool) $row['attended'];
        if ($row['position'] !== null) $row['position'] = (int) $row['position'];
    }
    return $rows;
}

function findBooking(string $reference, ?int $nurseId = null): array {
    $booking = bookingRows($reference, $nurseId)[0] ?? null;
    if (!$booking) fail(404, 'Booking not found.');
    return $booking;
}

function requireBookingAccess(string $reference): void {
    if (empty($_SESSION['bookings'][$reference])) {
        if (empty($_SESSION['staff'])) fail(404, 'Use My Bookings to look up your booking.');
        requireManager();
    }
}

function createBooking(array $data, bool $walkIn): array {
    $staff = $walkIn ? requireManager()['id'] : null;
    $slug = field($data, 'eventId', 100);
    $name = field($data, 'name', 180);
    $email = $data['email'] ?? '';
    $phone = $data['phone'] ?? '';
    if (!is_string($email)) fail(422, 'Enter a valid email address.');
    if (!is_string($phone)) fail(422, 'Enter a valid phone number.');
    $email = trim($email);
    $phone = trim($phone);
    if ($email === '' && !$walkIn) fail(422, 'Enter your email address.');
    if ($email === '' && $phone === '') fail(422, 'Enter an email address or a phone number for this walk-in.');
    if ($email !== '' && (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL))) {
        fail(422, 'Enter a valid email address.');
    }
    if ($phone !== '') {
        if ($walkIn) {
            field($data, 'phone', 50);
            if (!preg_match('/[0-9]/', $phone)) fail(422, 'Enter a valid phone number.');
        } elseif (!preg_match('/^\+?[0-9 ()-]{1,50}$/D', $phone)
            || !preg_match('/^[0-9]{7,15}$/D', preg_replace('/[^0-9]/', '', $phone))) {
            fail(422, 'Enter a phone number with 7 to 15 digits or leave it blank.');
        }
    }
    $referral = $walkIn ? 'general' : field($data, 'referral', 50);

    if (!$walkIn) {
        foreach (['resident', 'b40', 'eligible'] as $criterion) {
            if (($data[$criterion] ?? false) !== true) fail(422, 'Confirm the eligibility checklist.');
        }
        if (!in_array($data['income'] ?? null, ['below-2500', '2500-3999', '4000-plus'], true)) {
            fail(422, 'Choose a household income range.');
        }
    }
    // A retry from this form returns the original reference. The raw key is never stored.
    $token = hash('sha256', session_id() . '|' . $slug . '|' . requestKey($data));
    return transaction(function () use ($slug, $name, $phone, $email, $referral, $staff, $walkIn, $token) {
        $event = lockEvent($slug);
        $previous = query('SELECT reference, status FROM rose_bookings WHERE access_token_hash = ?', [$token])->fetch();
        if ($previous) return $previous + ['created' => false];
        $leader = null;
        if ($referral !== 'general') {
            $leader = query('SELECT id FROM rose_community_leaders WHERE referral_code = ?', [$referral])->fetchColumn();
            if (!$leader) fail(422, 'Choose a valid referral source.');
        }
        $full = fillWaitingPlaces((int) $event['id'], (int) $event['capacity']) === 0;
        if ($full && $walkIn) fail(409, 'This event is full. No walk-in place is available.');
        $status = $full ? 'waiting' : 'confirmed';
        $reference = 'ROSE-' . strtoupper(bin2hex(random_bytes(10)));
        query('INSERT INTO rose_bookings
              (event_id, reference, access_token_hash, participant_name, phone, email, leader_id, status, entry_type)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
            $event['id'], $reference, $token, $name, $phone === '' ? null : $phone, $email === '' ? null : $email, $leader,
            $status, $walkIn ? 'walk_in' : 'advance',
        ]);
        if ($walkIn) {
            $bookingId = db()->lastInsertId();
            query('INSERT INTO rose_attendance (booking_id, staff_id) VALUES (?, ?)', [$bookingId, $staff]);
        }
        return ['reference' => $reference, 'status' => $status, 'created' => true];
    });
}

function changeBooking(string $reference, string $action): void {
    $staff = null;
    if ($action === 'deleteCancelled') $staff = requireManager();
    elseif ($action === 'cancel') requireBookingAccess($reference);
    else $staff = requireStaff();

    $slug = query('SELECT e.slug FROM rose_events e JOIN rose_bookings b ON b.event_id = e.id
        WHERE b.reference = ?', [$reference])->fetchColumn();
    if (!$slug) fail(404, 'Booking not found.');

    transaction(function () use ($slug, $reference, $action, $staff) {
        $event = lockEvent($slug);
        $eventId = (int) $event['id'];
        if (($staff['role'] ?? null) === 'nurse' && !query(
            'SELECT 1 FROM rose_event_nurses WHERE event_id = ? AND nurse_id = ?',
            [$eventId, $staff['id']]
        )->fetchColumn()) fail(403, 'You are not assigned to this event.');

        $row = query('SELECT id, status FROM rose_bookings WHERE event_id = ? AND reference = ? FOR UPDATE',
            [$eventId, $reference])->fetch();
        if (!$row) fail(404, 'Booking not found.');
        if ($action === 'deleteCancelled') {
            if ($row['status'] !== 'cancelled') fail(409, 'Cancel the booking before deleting it.');
            query('DELETE FROM rose_bookings WHERE id = ?', [$row['id']]);
            return;
        }
        if ($action === 'cancel') {
            if ($row['status'] === 'cancelled') return;
            query('DELETE FROM rose_attendance WHERE booking_id = ?', [$row['id']]);
            query("UPDATE rose_bookings SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP WHERE id = ?", [$row['id']]);
            fillWaitingPlaces($eventId, (int) $event['capacity']);
            return;
        }
        if ($row['status'] !== 'confirmed') fail(409, 'Only confirmed bookings can change attendance.');
        if ($action === 'uncheckIn') {
            query('DELETE FROM rose_attendance WHERE booking_id = ?', [$row['id']]);
        } else {
            query('INSERT INTO rose_attendance (booking_id, staff_id) VALUES (?, ?)
                ON DUPLICATE KEY UPDATE booking_id = booking_id', [$row['id'], $staff['id']]);
        }
    });
}
