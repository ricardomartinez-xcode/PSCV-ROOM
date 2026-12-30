import { digest, tokenFromRequest, sessionCookie } from "./persistent-session";

export async function sessionKey(request: Request) {
  const token = tokenFromRequest(request);
  return token ? digest(token) : "";
}

export async function grantOwner(db:D1Database, cookie:string) {
  const key = await digest(cookie.split(";")[0].split("=")[1]);
  await db.batch([
    db.prepare("DELETE FROM rnid_switch WHERE issued<=unixepoch()-28800 OR token_hash IN (SELECT token_hash FROM app_sessions WHERE revoked_at IS NOT NULL)"),
    db.prepare(`INSERT INTO rnid_switch(token_hash,owner_sub)
      SELECT s.token_hash,r.subject FROM app_sessions s
      JOIN rnid_profiles r ON r.profile_id=s.profile_id AND r.legacy_subject=s.access_subject
      JOIN app_profiles p ON p.id=r.profile_id AND lower(trim(p.email))=r.email
      WHERE s.token_hash=? AND s.revoked_at IS NULL AND p.active=1 AND p.role='owner'
      AND r.email='ricardo_mtzh@outlook.com' RETURNING owner_sub`).bind(key)
  ]);
}

const scope = `SELECT g.owner_sub, o.profile_id AS admin, e.profile_id AS student,
 o.legacy_subject AS adminId, e.legacy_subject AS studentId, s.profile_id AS currentId,
 g.issued>unixepoch()-600 AS fresh
 FROM rnid_switch g JOIN app_sessions s ON g.token_hash=s.token_hash
 JOIN rnid_profiles o ON o.subject=g.owner_sub
 JOIN app_profiles a ON a.id=o.profile_id AND a.active=1 AND a.role='owner'
 AND lower(trim(a.email))=o.email AND o.email='ricardo_mtzh@outlook.com'
 LEFT JOIN rnid_pairs b ON b.owner_sub=o.subject
 LEFT JOIN rnid_profiles e ON e.subject=b.student_sub
 LEFT JOIN app_profiles p ON p.id=e.profile_id AND p.active=1 AND p.role='student'
 AND p.control_number='28699' AND lower(trim(p.email))=e.email
 WHERE g.token_hash=? AND s.revoked_at IS NULL AND g.issued>unixepoch()-28800
 AND (b.student_sub IS NULL OR p.id IS NOT NULL)
 AND ((s.profile_id=a.id AND s.access_subject=o.legacy_subject)
 OR (s.profile_id=p.id AND s.access_subject=e.legacy_subject))`;

export async function choices(db:D1Database,key:string) {
  return db.prepare(scope).bind(key).first<{owner_sub:string;admin:string;student:string|null;currentId:string;fresh:number}>();
}

export async function pair(db:D1Database,key:string,sub:string,email:string) {
  const ctx=await choices(db,key);
  if (!ctx?.fresh || ctx.student || ctx.currentId!==ctx.admin || sub===ctx.owner_sub) return false;
  // Only the existing school record with one unambiguous historical Access identity.
  await db.prepare(`INSERT INTO rnid_profiles(profile_id,legacy_subject,subject,email)
    SELECT p.id,min(s.access_subject),?,lower(trim(p.email)) FROM app_profiles p
    JOIN app_sessions s ON s.profile_id=p.id
    WHERE p.control_number='28699' AND p.active=1 AND p.role='student'
    AND lower(trim(p.email))=? AND lower(trim(p.email)) LIKE '%@univdep.edu.mx'
    AND EXISTS(SELECT 1 FROM (${scope}) WHERE fresh=1 AND currentId=admin)
    GROUP BY p.id HAVING count(DISTINCT s.access_subject)=1 AND min(s.access_subject)<>''
    ON CONFLICT DO NOTHING`).bind(sub,email,key).run();
  const result=await db.prepare(`INSERT INTO rnid_pairs(owner_sub,student_sub)
    SELECT c.owner_sub,r.subject FROM (${scope}) c JOIN rnid_profiles r ON r.subject=?
    JOIN app_profiles p ON p.id=r.profile_id AND p.control_number='28699'
    WHERE c.fresh=1 AND c.currentId=c.admin AND p.active=1 AND p.role='student'
    AND r.email=? AND lower(trim(p.email))=r.email AND r.email LIKE '%@univdep.edu.mx'
    AND r.legacy_subject<>c.adminId ON CONFLICT DO NOTHING RETURNING owner_sub`)
    .bind(key,sub,email).first();
  return !!result;
}

export async function changeProfile(db:D1Database,key:string,target:string) {
  if (target!=="student" && target!=="admin") return null;
  const token=crypto.randomUUID().replaceAll("-","")+crypto.randomUUID().replaceAll("-","");
  const row=await db.prepare(`WITH allowed AS MATERIALIZED (${scope})
    UPDATE app_sessions SET token_hash=?,
    profile_id=CASE WHEN ?='student' THEN allowed.student ELSE allowed.admin END,
    access_subject=CASE WHEN ?='student' THEN allowed.studentId ELSE allowed.adminId END
    FROM allowed WHERE token_hash=? AND revoked_at IS NULL AND allowed.student IS NOT NULL
    AND profile_id<>CASE WHEN ?='student' THEN allowed.student ELSE allowed.admin END
    RETURNING token_hash`).bind(key,await digest(token),target,target,key,target).first();
  return row ? sessionCookie(token) : null;
}
