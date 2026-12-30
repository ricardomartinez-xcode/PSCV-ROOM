import { getCloudflareEnv, getD1 } from "@/lib/server/cloudflare";
import { readPersistentIdentity } from "@/lib/server/persistent-session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const env = await getCloudflareEnv() as unknown as { RNID_PILOT?: string };
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://auth.relnets.com https://login.microsoftonline.com https://login.live.com",
    "Content-Type": "text/html; charset=utf-8",
  };
  if (env.RNID_PILOT !== "enabled" || new URL(request.url).origin !== "https://app.relnets.com")
    return new Response(null, {status: 404, headers});
  const db = await getD1();
  const session = await readPersistentIdentity(db, request);
  const linked = session && await db.prepare(
    "SELECT 1 FROM rnid_profiles r JOIN app_profiles p ON p.id=r.profile_id WHERE p.active=1 AND lower(trim(p.email))=? AND r.email=? AND r.legacy_subject=?"
  ).bind(session.email,session.email,session.subject).first();
  const link = session && !linked;
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PSCV-ROOM · RelNets ID</title>
<style>body{font:1rem/1.6 system-ui;color:#163255;background:#f3f6fc;margin:0}main{max-width:28rem;margin:10vh auto;padding:2rem}button{font:inherit;background:#1847b6;color:white;border:0;border-radius:.7rem;padding:.8rem 1rem;cursor:pointer}a{display:inline-block;margin-top:1.5rem;color:#16449b}</style>
<main><strong>PSCV-ROOM</strong><h1>${link?"Vincula tu cuenta":linked?"Accede con RelNets ID":"Confirma tu perfil escolar"}</h1>
<p>${link?"Usa la cuenta Microsoft que corresponde al correo de tu perfil escolar. Al continuar, autorizas vincularla con tu perfil actual.":linked?"Tu perfil ya está vinculado. Vuelve a entrar con Microsoft para comprobar el acceso directo.":"Para vincular tu cuenta por primera vez, entra con tu acceso habitual. Volverás aquí para confirmar tu cuenta Microsoft. Usa la misma ventana durante todo el proceso."}</p>
 ${!session?'<a href="/api/auth/login?pilot=1">Iniciar sesión escolar y volver</a><p>¿Ya vinculaste tu cuenta?</p>':""}
<form method="post" action="/api/auth/relnets?mode=${link?"link":"login"}"><button>${link?"Vincular con Microsoft":"Entrar con una cuenta ya vinculada"}</button></form>
<a href="/api/auth/login">Usar el acceso habitual</a></main></html>`,{headers});
}
