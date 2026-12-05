-- Run on an existing local or hosted ROSE database. Preserve existing counters.
SELECT CONCAT_WS(', ',
    IF(COUNT(CASE WHEN COLUMN_NAME = 'failed_login_attempts' THEN 1 END) = 0,
       'ADD COLUMN failed_login_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0', NULL),
    IF(COUNT(CASE WHEN COLUMN_NAME = 'first_failed_login_at' THEN 1 END) = 0,
       'ADD COLUMN first_failed_login_at DATETIME NULL', NULL),
    IF(COUNT(CASE WHEN COLUMN_NAME = 'locked_until' THEN 1 END) = 0,
       'ADD COLUMN locked_until DATETIME NULL', NULL)
) INTO @rose_login_changes
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rose_staff_users';
SET @rose_sql = IF(@rose_login_changes = '', 'DO 0', CONCAT('ALTER TABLE rose_staff_users ', @rose_login_changes));
PREPARE rose_update FROM @rose_sql;
EXECUTE rose_update;
DEALLOCATE PREPARE rose_update;
