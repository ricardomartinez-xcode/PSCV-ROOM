import { createRemoteJWKSet, jwtVerify } from "jose";
import { getCloudflareEnv, getD1 } from "@/lib/server/cloudflare";
import { createPersistentSession, readPersistentIdentity, revokePersistentSession } from "@/lib/server/persistent-session";

const origin = "https://app.relnets.com";
const callback = origin + "/api/auth/relnets";
const issuer = "https://auth.relnets.com/realms/auth-relnets";
const oidc = issuer + "/protocol/openid-connect";
const client = "pscv-room-web";
const keys = createRemoteJWKSet(new URL(oidc + "/certs"));
const cookie = "__Host-pscv_oidc";
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/, "");
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const hash = async (s:string) => encode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
function reply(status:number, location?:string, verifier="", reason="No pudimos completar el acceso. Inténtalo de nuevo.") {
  const headers = new Headers({"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"});
  if (location) headers.set("Location",location);
  headers.append("Set-Cookie",cookie+"="+verifier+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+(verifier?300:0));
  if (!location) {
    headers.set("Content-Type","text/html; charset=utf-8");
    headers.set("Content-Security-Policy","default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  }
  return new Response(location?null:`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Acceso a PSCV-ROOM</title><main><h1>PSCV-ROOM</h1><p>${reason}</p><a href="/api/auth/pilot">Volver al inicio de sesión</a><p><a href="/api/auth/login">Usar el acceso habitual</a></p></main></html>`,{status,headers});
}
async function handle(req: Request) {
  const env = await getCloudflareEnv() as unknown as { RNID_PILOT?:string };
  const url = new URL(req.url);
  if (env.RNID_PILOT !== "enabled" || url.origin!==origin || url.pathname!=="/api/auth/relnets") return new Response(null,{status:404});
  const db = await getD1();
  async function current() {
    const session = await readPersistentIdentity(db,req);
    if (!session || session.subject.startsWith("rnid:")) return null;
    const profile = await db.prepare("SELECT id FROM app_profiles WHERE active=1 AND lower(trim(email))=? GROUP BY lower(trim(email)) HAVING count(*)=1").bind(session.email).first<{id:string}>();
    return profile?.id ?? null;
  }
  if (req.method==="POST") {
    // Browsers normally send Origin on POST. If it is omitted, accept only
    // an explicitly same-origin Fetch Metadata request to the canonical HTTPS host.
    // Never accept cross-origin or merely same-site requests.
    const requestOrigin = req.headers.get("origin");
    const fetchSite = req.headers.get("sec-fetch-site");
    const host = req.headers.get("host");
    const sameOriginRequest =
      requestOrigin === origin ||
      (requestOrigin === null &&
        fetchSite === "same-origin" &&
        host === new URL(origin).host &&
        url.protocol === "https:");
    if (!sameOriginRequest) return reply(403,undefined,"","Solicitud de origen no válido. (R01)");
    const mode=url.searchParams.get("mode");
    if (mode!=="link" && mode!=="login") return reply(400);
    const profile=mode==="link"?await current():null;
    if (mode==="link" && !profile) return reply(403,undefined,"","Inicia sesión en PSCV-ROOM antes de confirmar tu cuenta. (R02)");
    const verifier=random(), challenge=await hash(verifier), state=random();
    await db.batch([
      db.prepare("DELETE FROM rnid_attempts WHERE expires<=unixepoch()"),
      db.prepare("INSERT INTO rnid_attempts(state,challenge,profile_id,expires) VALUES(?,?,?,unixepoch()+300)").bind(state,challenge,profile)
    ]);
    const params=new URLSearchParams({client_id:client,redirect_uri:callback,response_type:"code",scope:"openid email",state,nonce:await hash("nonce:"+verifier),code_challenge:challenge,code_challenge_method:"S256",prompt:"login"});
    if (mode==="link") params.set("kc_idp_hint","microsoft");
    return reply(303,oidc+"/auth?"+params,verifier);
  }
  const q=url.searchParams;
  const tokens=(req.headers.get("cookie")||"").split(";").map(s=>s.trim()).filter(s=>s.startsWith(cookie+"="));
  const verifier=tokens[0]?.slice(cookie.length+1)||"";
  if (tokens.length!==1 || !/^[A-Za-z0-9_-]{43}$/.test(verifier) || q.has("error") ||
      ["code","state","iss"].some(k=>q.getAll(k).length!==1 || !q.get(k)) || q.get("iss")!==issuer) return reply(403,undefined,"","No se completó el retorno de RelNets ID. Repite el proceso en la misma ventana. (R03)");
  const attempt=await db.prepare("DELETE FROM rnid_attempts WHERE state=? AND challenge=? AND expires>unixepoch() RETURNING profile_id")
    .bind(q.get("state"),await hash(verifier)).first<{profile_id:string|null}>();
  if (!attempt || (attempt.profile_id && await current()!==attempt.profile_id)) return reply(403,undefined,"","El intento venció o cambió tu sesión escolar. Vuelve a empezar. (R04)");
  // Reject obsolete account-switch flow states from earlier releases.
  if (q.get("state")!.startsWith("pair.")) return reply(403);
  const result=await fetch(oidc+"/token",{method:"POST",redirect:"error",body:new URLSearchParams({
    grant_type:"authorization_code",client_id:client,redirect_uri:callback,code:q.get("code")!,code_verifier:verifier
  })});
  if (!result.ok) return reply(403,undefined,"","RelNets ID no pudo canjear el código de acceso. Repite el inicio. (R05)");
  const {id_token}=await result.json() as {id_token:string};
  const {payload:p}=await jwtVerify(id_token,keys,{issuer,audience:client,algorithms:["RS256"],maxTokenAge:"5m",requiredClaims:["sub","exp","iat","nonce","azp"]});
  if (p.azp!==client || p.nonce!==await hash("nonce:"+verifier) ||
      p.email_verified!==true || typeof p.email!=="string" || !p.sub || typeof p.sub!=="string") return reply(403,undefined,"","RelNets ID no confirmó tu identidad o el correo verificado. (R06)");
  const email=p.email.trim().toLowerCase();
  if (!email) return reply(403,undefined,"","Falta el correo verificado. (R07)");
  if (attempt.profile_id) {
    const prior=await readPersistentIdentity(db,req);
    if (p.identity_provider!=="microsoft" || !prior || prior.email!==email) return reply(403,undefined,"","Comprueba que usas el correo Microsoft de tu sesión escolar. (R08)");
    await db.prepare("INSERT INTO rnid_profiles(profile_id,legacy_subject,subject,email) SELECT id,?,?,? FROM app_profiles WHERE id=? AND active=1 AND lower(trim(email))=? ON CONFLICT DO NOTHING")
      .bind(prior.subject,p.sub,email,attempt.profile_id,email).run();
  }
  const match=await db.prepare("SELECT p.id,r.legacy_subject FROM app_profiles p JOIN rnid_profiles r ON r.profile_id=p.id WHERE p.active=1 AND r.subject=? AND lower(trim(p.email))=r.email AND (r.email=? OR EXISTS (SELECT 1 FROM rnid_profile_login_emails a WHERE a.profile_id=p.id AND a.email=? AND NOT EXISTS (SELECT 1 FROM app_profiles other WHERE other.id<>p.id AND lower(trim(other.email))=a.email)))")
    .bind(p.sub,email,email).first<{id:string;legacy_subject:string}>();
  if (!match || (attempt.profile_id && match.id!==attempt.profile_id)) return reply(403,undefined,"","Tu identidad aún no está autorizada para este usuario. Utiliza el acceso habitual. (R09)");
  await revokePersistentSession(db,req);
  const session=await createPersistentSession(db,match.id,match.legacy_subject);
  if (!attempt.profile_id) await db.prepare("UPDATE rnid_profiles SET login_at=unixepoch() WHERE profile_id=? AND subject=?").bind(match.id,p.sub).run();
  const response=reply(303,origin+"/");
  response.headers.append("Set-Cookie",session);
  return response;
}
export async function GET(req:Request) { try { return await handle(req); } catch { return reply(403,undefined,"","No se pudo procesar la respuesta de RelNets ID. (R10)"); } }
export async function POST(req:Request) { return GET(req); }
