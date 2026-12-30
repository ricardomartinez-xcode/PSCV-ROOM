import { grantOwner, sessionKey, choices, pair } from "@/lib/server/profile-switch";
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
  return new Response(location?null:`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Acceso a PSCV-ROOM</title><main><h1>PSCV-ROOM</h1><p>${reason}</p><a href="/api/auth/pilot">Volver a la vinculación</a><p><a href="/api/auth/login?pilot=1">Confirmar mi sesión escolar</a></p></main></html>`,{status,headers});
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
    if (req.headers.get("origin")!==origin) return reply(403,undefined,"","Solicitud de origen no válido. (R01)");
    const mode=url.searchParams.get("mode");
    const pairing=mode==="pair";
    if (!pairing && mode!=="link" && mode!=="login") return reply(400);
    const profile=mode==="link" || pairing ? await current():null;
    if (pairing) {
      const ctx=await choices(db,await sessionKey(req));
      if (!ctx?.fresh || ctx.student || profile!==ctx.admin) return reply(403,undefined,"","Confirma primero tu cuenta administrativa. (P01)");
    }
    if (mode==="link" && !profile) return reply(403,undefined,"","Inicia sesión en PSCV-ROOM antes de vincular tu cuenta. (R02)");
    const verifier=random(), challenge=await hash(verifier);
    const state=pairing?"pair."+await hash(verifier+":"+await sessionKey(req)):random();
    await db.batch([
      db.prepare("DELETE FROM rnid_attempts WHERE expires<=unixepoch()"),
      db.prepare("INSERT INTO rnid_attempts(state,challenge,profile_id,expires) VALUES(?,?,?,unixepoch()+300)").bind(state,challenge,profile)
    ]);
    const params=new URLSearchParams({client_id:client,redirect_uri:callback,response_type:"code",scope:"openid email",state,nonce:await hash("nonce:"+verifier),code_challenge:challenge,code_challenge_method:"S256",kc_idp_hint:"microsoft",prompt:"login"});
    return reply(303,oidc+"/auth?"+params,verifier);
  }
  const q=url.searchParams;
  const tokens=(req.headers.get("cookie")||"").split(";").map(s=>s.trim()).filter(s=>s.startsWith(cookie+"="));
  const verifier=tokens[0]?.slice(cookie.length+1)||"";
  if (tokens.length!==1 || !/^[A-Za-z0-9_-]{43}$/.test(verifier) || q.has("error") ||
      ["code","state","iss"].some(k=>q.getAll(k).length!==1 || !q.get(k)) || q.get("iss")!==issuer) return reply(403,undefined,"","No se completó el retorno de Microsoft. Repite el proceso en la misma ventana. (R03)");
  const attempt=await db.prepare("DELETE FROM rnid_attempts WHERE state=? AND challenge=? AND expires>unixepoch() RETURNING profile_id")
    .bind(q.get("state"),await hash(verifier)).first<{profile_id:string|null}>();
  if (!attempt || (attempt.profile_id && await current()!==attempt.profile_id)) return reply(403,undefined,"","El intento venció o cambió tu sesión escolar. Vuelve a empezar. (R04)");
  const pairing=q.get("state")!.startsWith("pair.");
  if (pairing && (!attempt.profile_id || q.get("state")!=="pair."+await hash(verifier+":"+await sessionKey(req)))) return reply(403);
  const result=await fetch(oidc+"/token",{method:"POST",redirect:"error",body:new URLSearchParams({
    grant_type:"authorization_code",client_id:client,redirect_uri:callback,code:q.get("code")!,code_verifier:verifier
  })});
  if (!result.ok) return reply(403,undefined,"","RelNets ID no pudo canjear el código de acceso. Repite el inicio. (R05)");
  const {id_token}=await result.json() as {id_token:string};
  const {payload:p}=await jwtVerify(id_token,keys,{issuer,audience:client,algorithms:["RS256"],maxTokenAge:"5m",requiredClaims:["sub","exp","iat","nonce","azp"]});
  if (p.azp!==client || p.nonce!==await hash("nonce:"+verifier) || p.identity_provider!=="microsoft" ||
      p.email_verified!==true || typeof p.email!=="string" || !p.sub || typeof p.sub!=="string") return reply(403,undefined,"","RelNets ID no confirmó el proveedor Microsoft o el correo verificado. (R06)");
  const email=p.email.trim().toLowerCase();
  if (!email) return reply(403,undefined,"","Falta el correo de Microsoft. (R07)");
  if (pairing) {
    const ok=await pair(db,await sessionKey(req),p.sub,email);
    return ok ? reply(303,origin+"/api/auth/pilot") : reply(403,undefined,"","No se confirmó el perfil 28699. Selecciona la cuenta educativa de UNIVDEP. (P02)");
  }
  if (attempt.profile_id) {
    const prior=await readPersistentIdentity(db,req);
    if (!prior || prior.email!==email) return reply(403,undefined,"","Comprueba que usas el correo Microsoft de tu sesión escolar. (R08)");
    await db.prepare("INSERT INTO rnid_profiles(profile_id,legacy_subject,subject,email) SELECT id,?,?,? FROM app_profiles WHERE id=? AND active=1 AND lower(trim(email))=? ON CONFLICT DO NOTHING")
      .bind(prior.subject,p.sub,email,attempt.profile_id,email).run();
  }
  const match=await db.prepare("SELECT p.id,r.legacy_subject FROM app_profiles p JOIN rnid_profiles r ON r.profile_id=p.id WHERE p.active=1 AND r.subject=? AND r.email=? AND lower(trim(p.email))=?")
    .bind(p.sub,email,email).first<{id:string;legacy_subject:string}>();
  if (!match || (attempt.profile_id && match.id!==attempt.profile_id)) return reply(403,undefined,"","No se pudo confirmar el vínculo. Si es tu primer acceso, confirma primero tu sesión escolar. (R09)");
  await revokePersistentSession(db,req);
  const session=await createPersistentSession(db,match.id,match.legacy_subject);
  if (!attempt.profile_id) await db.prepare("UPDATE rnid_profiles SET login_at=unixepoch() WHERE profile_id=? AND subject=?").bind(match.id,p.sub).run();
  const owner=email==="ricardo_mtzh@outlook.com";
  if (owner) await grantOwner(db,session);
  const response=reply(303,origin+(owner?"/api/auth/pilot":"/"));
  response.headers.append("Set-Cookie",session);
  return response;
}
export async function GET(req:Request) { try { return await handle(req); } catch { return reply(403,undefined,"","No se pudo procesar la respuesta de RelNets ID. (R10)"); } }
export async function POST(req:Request) { return GET(req); }
