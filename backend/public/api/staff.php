<?php
declare(strict_types=1);
require __DIR__ . '/../../src/bootstrap.php';

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        $staff = currentStaff();
        respond(['signedIn' => $staff !== null, 'role' => $staff['role'] ?? null]);

    case 'POST':
        $data = body();
        if (($data['action'] ?? '') === 'logout') {
            unset($_SESSION['staff']);
            session_regenerate_id(true);
            respond(['signedIn' => false]);
        }

        $email = field($data, 'email', 254);
        $password = $data['password'] ?? null;
        if (!is_string($password)) {
            fail(401, 'The email or password is incorrect.');
        }

        // Keep simultaneous attempts from overwriting the saved count.
        $result = transaction(function () use ($email, $password) {
            $user = query("SELECT id, role, password_hash, failed_login_attempts,
                    COALESCE(first_failed_login_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE), 0) AS within_window,
                    COALESCE(TIMESTAMPDIFF(SECOND, NOW(), locked_until), 0) AS lock_seconds
                FROM rose_staff_users
                WHERE email = ? AND active = 1 AND role IN ('manager', 'nurse')
                FOR UPDATE", [$email])->fetch();

            if (!$user) return ['status' => 401];

            if ((int) $user['lock_seconds'] > 0) {
                return ['status' => 429, 'retryAfter' => (int) $user['lock_seconds']];
            }

            if (password_verify($password, $user['password_hash'])) {
                query('UPDATE rose_staff_users SET failed_login_attempts = 0,
                    first_failed_login_at = NULL, locked_until = NULL WHERE id = ?', [$user['id']]);
                return ['status' => 200, 'id' => $user['id'], 'role' => $user['role']];
            }

            // Start again when the previous 15-minute window has ended.
            $attempts = (int) $user['within_window'] === 1
                ? (int) $user['failed_login_attempts'] + 1
                : 1;

            query('UPDATE rose_staff_users SET failed_login_attempts = ?,
                    first_failed_login_at = CASE WHEN ? = 1 THEN NOW() ELSE first_failed_login_at END,
                    locked_until = CASE WHEN ? >= 5 THEN DATE_ADD(NOW(), INTERVAL 15 MINUTE) ELSE NULL END
                WHERE id = ?', [$attempts, $attempts, $attempts, $user['id']]);

            return ['status' => $attempts >= 5 ? 429 : 401, 'retryAfter' => 900];
        });

        // Save the attempt count before returning an error.
        if ($result['status'] === 429) {
            header('Retry-After: ' . $result['retryAfter']);
            fail(429, 'Too many incorrect login attempts. Try again later.');
        }
        if ($result['status'] !== 200) {
            fail(401, 'The email or password is incorrect.');
        }

        session_regenerate_id(true);
        $_SESSION['staff'] = (int) $result['id'];
        respond(['signedIn' => true, 'role' => $result['role']]);

    default:
        methodNotAllowed('GET, POST');
}
