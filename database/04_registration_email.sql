-- ROSE registration contacts

SET @rose_add_email = (
    SELECT IF(COUNT(*) = 0, 'ADD COLUMN email VARCHAR(254) NULL', NULL)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'rose_bookings'
      AND COLUMN_NAME = 'email'
);

SET @rose_optional_phone = (
    SELECT CONCAT('MODIFY COLUMN phone ', COLUMN_TYPE,
        IF(CHARACTER_SET_NAME IS NULL, '', CONCAT(' CHARACTER SET ', CHARACTER_SET_NAME)),
        IF(COLLATION_NAME IS NULL, '', CONCAT(' COLLATE ', COLLATION_NAME)), ' NULL')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'rose_bookings'
      AND COLUMN_NAME = 'phone'
      AND IS_NULLABLE = 'NO'
);

SET @rose_changes = CONCAT_WS(', ', @rose_add_email, @rose_optional_phone);
SET @rose_sql = IF(@rose_changes = '',
    'SELECT ''Registration contact columns are already up to date'' AS result',
    CONCAT('ALTER TABLE rose_bookings ', @rose_changes));
PREPARE rose_registration_update FROM @rose_sql;
EXECUTE rose_registration_update;
DEALLOCATE PREPARE rose_registration_update;
