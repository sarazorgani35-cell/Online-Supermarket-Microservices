CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'CLIENT',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

INSERT INTO users (id, email, password_hash, full_name, role) VALUES
  (1, 'sara@test.com', '$2b$10$x97KvnJyqz4pNSKFW.KnveUd552y3cfz488LwyYu.OTUXR25ljNgG', 'Sara', 'ADMIN'),
  (3, 'client@test.com', '$2b$10$Z1BriW1B1Ro7t4U556PtOOOceYRK/3XrV3DOePWxcf0SK596ZDtdi', 'Client', 'CLIENT')
ON CONFLICT DO NOTHING;

SELECT setval('users_id_seq', 3);
