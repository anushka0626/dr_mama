CREATE ROLE patient_auth LOGIN;
CREATE SCHEMA patient_access;
CREATE TABLE patient_access.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile text UNIQUE NOT NULL CHECK (mobile ~ '^[6-9][0-9]{9}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE patient_access.sessions (
  digest text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES patient_access.accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX session_account ON patient_access.sessions(account_id);
GRANT USAGE ON SCHEMA patient_access TO patient_auth;
GRANT SELECT, INSERT, DELETE ON patient_access.accounts, patient_access.sessions TO patient_auth;
