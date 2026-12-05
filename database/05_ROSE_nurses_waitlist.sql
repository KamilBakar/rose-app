-- Select your existing ROSE database in TablePlus or phpMyAdmin before importing.
CREATE TABLE IF NOT EXISTS rose_event_nurses (
    event_id INT UNSIGNED NOT NULL PRIMARY KEY,
    nurse_id INT UNSIGNED NOT NULL,
    INDEX idx_nurse_events (nurse_id, event_id),
    FOREIGN KEY (event_id) REFERENCES rose_events(id) ON DELETE CASCADE,
    FOREIGN KEY (nurse_id) REFERENCES rose_staff_users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

START TRANSACTION;
-- Preserve an existing account's password on repeated imports.
INSERT INTO rose_staff_users (email, password_hash, role, active)
VALUES ('nurse@example.com', '$2y$12$GDM0dQauXXbz/6YrZwGareDOpR/gjc31TZOWVR1aHFxGAmYoivPRW', 'nurse', 1)
ON DUPLICATE KEY UPDATE id = id;

-- Lock published events during the repair without returning a result grid to phpMyAdmin.
SET @rose_published_event_count = (
    SELECT COUNT(*) FROM rose_events WHERE publication_status = 'published' FOR UPDATE
);
-- Repair vacancies left before automatic promotion was introduced, oldest booking first.
UPDATE rose_bookings b
JOIN (
    SELECT w.id, COUNT(earlier.id) AS queue_position,
           e.capacity, COALESCE(c.confirmed, 0) AS confirmed
    FROM rose_bookings w
    JOIN rose_bookings earlier ON earlier.event_id = w.event_id
        AND earlier.status = 'waiting' AND earlier.id <= w.id
    JOIN rose_events e ON e.id = w.event_id AND e.publication_status = 'published'
    LEFT JOIN (
        SELECT event_id, COUNT(*) AS confirmed
        FROM rose_bookings WHERE status = 'confirmed' GROUP BY event_id
    ) c ON c.event_id = w.event_id
    WHERE w.status = 'waiting'
    GROUP BY w.id, e.capacity, c.confirmed
) q ON q.id = b.id
SET b.status = 'confirmed'
WHERE b.status = 'waiting' AND q.confirmed + q.queue_position <= q.capacity;
COMMIT;
