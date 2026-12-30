CREATE TABLE rnid_pairs (
 owner_sub TEXT PRIMARY KEY NOT NULL REFERENCES rnid_profiles(subject) ON DELETE CASCADE,
 student_sub TEXT NOT NULL UNIQUE REFERENCES rnid_profiles(subject) ON DELETE CASCADE,
 paired_at INTEGER NOT NULL DEFAULT (unixepoch()),
 CHECK(owner_sub<>student_sub)
);
CREATE TABLE rnid_switch (
 token_hash TEXT PRIMARY KEY NOT NULL REFERENCES app_sessions(token_hash) ON UPDATE CASCADE ON DELETE CASCADE,
 owner_sub TEXT NOT NULL REFERENCES rnid_profiles(subject) ON DELETE CASCADE,
 issued INTEGER NOT NULL DEFAULT (unixepoch())
);