CREATE TABLE IF NOT EXISTS zermelo_sessions (
  session_hash TEXT PRIMARY KEY,
  encrypted_credentials TEXT NOT NULL,
  portal TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS zermelo_sessions_expiry
  ON zermelo_sessions (expires_at);
