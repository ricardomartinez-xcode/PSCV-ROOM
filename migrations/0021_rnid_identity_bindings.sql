-- Preserve the existing pilot bindings and support administrative preassignment
-- of a verified OIDC identity's alternative email without granting new roles.
CREATE TABLE IF NOT EXISTS rnid_profiles (
 profile_id TEXT PRIMARY KEY NOT NULL REFERENCES app_profiles(id),
 legacy_subject TEXT NOT NULL,
 subject TEXT NOT NULL UNIQUE,
 email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 linked_at INTEGER NOT NULL DEFAULT (unixepoch()),
 login_at INTEGER
);
CREATE TABLE IF NOT EXISTS rnid_attempts (
 state TEXT PRIMARY KEY NOT NULL,
 challenge TEXT NOT NULL,
 profile_id TEXT REFERENCES app_profiles(id),
 expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rnid_expiry ON rnid_attempts(expires);
CREATE TABLE IF NOT EXISTS rnid_profile_login_emails (
 profile_id TEXT NOT NULL REFERENCES rnid_profiles(profile_id),
 email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 PRIMARY KEY (profile_id,email),
 CHECK(email=lower(trim(email)) AND length(email)>0)
);
