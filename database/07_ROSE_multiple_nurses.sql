-- Run after 05_ROSE_nurses_waitlist.sql in your existing ROSE database.
-- The pair identifies an assignment. Existing event/nurse pairs are retained.
SET @rose_sql = IF((
    SELECT GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX)
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rose_event_nurses' AND INDEX_NAME = 'PRIMARY'
) = 'event_id,nurse_id', 'DO 0',
    'ALTER TABLE rose_event_nurses DROP PRIMARY KEY, ADD PRIMARY KEY (event_id, nurse_id)');
PREPARE rose_update FROM @rose_sql;
EXECUTE rose_update;
DEALLOCATE PREPARE rose_update;

-- Re-importing preserves the account's current password.
INSERT INTO rose_staff_users (email, password_hash, role, active)
VALUES ('nurse2@example.com', '$2y$12$OGsFuZhSEJqP8hC/qoTf9uObfB3V39DFNaosh7GHWil8.GiWqVb6a', 'nurse', 1)
ON DUPLICATE KEY UPDATE id = id;
