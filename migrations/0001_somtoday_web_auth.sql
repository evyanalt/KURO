CREATE TABLE IF NOT EXISTS somtoday_oauth_attempts (
  state_hash TEXT PRIMARY KEY,
  nonce_hash TEXT NOT NULL,
  encrypted_payload TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS somtoday_sessions (
  session_hash TEXT PRIMARY KEY,
  encrypted_credentials TEXT NOT NULL,
  school_name TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS somtoday_oauth_attempts_expiry
  ON somtoday_oauth_attempts (expires_at);

CREATE INDEX IF NOT EXISTS somtoday_sessions_expiry
  ON somtoday_sessions (expires_at);
