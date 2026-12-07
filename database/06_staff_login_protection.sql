ALTER TABLE rose_staff_users
    ADD COLUMN failed_login_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN first_failed_login_at DATETIME NULL,
    ADD COLUMN locked_until DATETIME NULL;