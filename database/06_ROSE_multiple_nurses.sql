-- Adds a second nurse
ALTER TABLE rose_event_nurses
    DROP PRIMARY KEY,
    ADD PRIMARY KEY (event_id, nurse_id);

INSERT INTO rose_staff_users (email, password_hash, role, active)
VALUES ('nurse2@example.com', '$2y$12$OGsFuZhSEJqP8hC/qoTf9uObfB3V39DFNaosh7GHWil8.GiWqVb6a', 'nurse', 1)
ON DUPLICATE KEY UPDATE id = id;
