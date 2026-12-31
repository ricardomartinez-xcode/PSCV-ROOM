import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const pilot = read("../app/api/auth/pilot/route.ts");
const oidc = read("../app/api/auth/relnets/route.ts");

test("same-origin POST accepts canonical Origin or strict Fetch Metadata fallback", () => {
  assert.match(pilot, /"Referrer-Policy": "same-origin"/);
  assert.match(oidc, /requestOrigin === origin/);
  assert.match(oidc, /requestOrigin === null/);
  assert.match(oidc, /fetchSite === "same-origin"/);
  assert.match(oidc, /host === new URL\(origin\)\.host/);
  assert.match(oidc, /url\.protocol === "https:"/);
  assert.match(oidc, /if \(!sameOriginRequest\)/);
});
test("no special owner/student pairing prompt or elevated switching path", () => {
  assert.doesNotMatch(pilot, /mode=pair|changeProfile|Confirmar cuenta educativa/);
  assert.doesNotMatch(oidc, /grantOwner|\bpairing\b|owner\?"/);
  assert.match(oidc, /reply\(303,origin\+"\/"\)/);
});
test("OIDC verifies immutable subject before matching a separately approved login email", () => {
  // The actual query from the production route is exercised on SQLite, not a mock.
  const query = oidc.match(/prepare\("(SELECT p.id,r.legacy_subject FROM app_profiles p JOIN rnid_profiles r[^"]+)"\)/)?.[1];
  assert.ok(query);
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE app_profiles(id TEXT PRIMARY KEY, email TEXT UNIQUE COLLATE NOCASE, active INTEGER NOT NULL);");
  db.exec(read("../migrations/0021_rnid_identity_bindings.sql"));
  db.exec("INSERT INTO app_profiles VALUES ('admin','owner@example.test',1),('school','student@example.test',1); INSERT INTO rnid_profiles(profile_id,legacy_subject,subject,email) VALUES ('admin','legacy-admin','owner-sub','owner@example.test'),('school','legacy-school','school-sub','student@example.test'); INSERT INTO rnid_profile_login_emails VALUES ('admin','alias@example.test');");
  const select = (sub: string, email: string) => db.prepare(query).get(sub,email,email)?.id;
  assert.equal(select("owner-sub","owner@example.test"),"admin");
  assert.equal(select("owner-sub","alias@example.test"),"admin");
  assert.equal(select("school-sub","student@example.test"),"school");
  assert.equal(select("school-sub","alias@example.test"),undefined);
  assert.equal(select("attacker-sub","alias@example.test"),undefined);
  assert.equal(select("owner-sub","student@example.test"),undefined);
  db.exec("INSERT INTO rnid_profile_login_emails VALUES ('admin','student@example.test')");
  assert.equal(select("owner-sub","student@example.test"),undefined);
  db.exec("UPDATE app_profiles SET active=0 WHERE id='admin'");
  assert.equal(select("owner-sub","alias@example.test"),undefined);
  assert.equal(select("school-sub","student@example.test"),"school");
  db.close();
});
