-- Creates the prototype manager account if it does not already exist.
INSERT INTO rose_staff_users (email, password_hash, role, active)
VALUES ('staff@example.com', '$2y$12$x/Q8KOOaVyOVQuMV9jpkpOq9X82mgBArLt4UX.rzEkhFhGt4hka46', 'manager', 1)
ON DUPLICATE KEY UPDATE id = id;
