CREATE TABLE rnid_profiles (
 profile_id TEXT PRIMARY KEY NOT NULL REFERENCES app_profiles(id),
 legacy_subject TEXT NOT NULL,
 subject TEXT NOT NULL UNIQUE,
 email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 linked_at INTEGER NOT NULL DEFAULT (unixepoch()),
 login_at INTEGER
);
CREATE TABLE rnid_attempts (
 state TEXT PRIMARY KEY NOT NULL,
 challenge TEXT NOT NULL,
 profile_id TEXT REFERENCES app_profiles(id),
 expires INTEGER NOT NULL
);
CREATE INDEX rnid_expiry ON rnid_attempts(expires);
