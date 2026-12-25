CREATE TABLE users (id TEXT PRIMARY KEY, login TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE portfolios (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, slug TEXT UNIQUE NOT NULL, draft TEXT NOT NULL, published TEXT, updated_at INTEGER NOT NULL);
