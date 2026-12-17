-- Run once in a dedicated Turso database. Never reset on application startup.
CREATE TABLE IF NOT EXISTS paratera_calls (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  model TEXT NOT NULL,
  stage TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'reserved',
  http_status INTEGER,
  input_tokens INTEGER,
  output_tokens INTEGER,
  held_micro_cny INTEGER NOT NULL CHECK (held_micro_cny >= 0)
) STRICT;
