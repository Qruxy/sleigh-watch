-- Letter Wall: first name, town and one wish, shown only after a grown-up
-- opted in and a moderator approved it.
CREATE TABLE IF NOT EXISTS letters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  town TEXT NOT NULL,
  region TEXT NOT NULL,
  wish TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  created_at INTEGER NOT NULL,
  ip_hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS letters_status_id ON letters (status, id DESC);
CREATE INDEX IF NOT EXISTS letters_ip_time ON letters (ip_hash, created_at);
