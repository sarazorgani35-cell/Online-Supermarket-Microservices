CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  owner_name VARCHAR(100) NOT NULL,
  account_number VARCHAR(30) UNIQUE NOT NULL,
  balance NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  from_account INTEGER REFERENCES accounts(id),
  to_account INTEGER REFERENCES accounts(id),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  order_id INTEGER,
  status VARCHAR(10) NOT NULL,
  reason TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

INSERT INTO accounts (owner_name, account_number, balance) VALUES
  ('Supermarche', 'SUPERMARCHE-001', 0),
  ('Sara', 'CLIENT-001', 10000)
ON CONFLICT DO NOTHING;
