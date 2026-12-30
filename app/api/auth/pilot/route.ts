import { getCloudflareEnv, getD1 } from "@/lib/server/cloudflare";
import { readPersistentIdentity } from "@/lib/server/persistent-session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const env = await getCloudflareEnv() as unknown as { RNID_PILOT?: string };
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "same-origin",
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
<main><strong>PSCV-ROOM</strong><h1>Inicia sesión</h1>
<p>Accede con tu identidad RelNets ID. Se conservarán los permisos y datos del usuario correspondiente.</p>
<form method="post" action="/api/auth/relnets?mode=login"><button>Continuar con RelNets ID</button></form>
${link?'<p>Si aún no se ha confirmado tu identidad de RelNets ID, puedes acreditar el mismo correo de tu sesión actual.</p><form method="post" action="/api/auth/relnets?mode=link"><button>Confirmar mi propia cuenta Microsoft</button></form>':""}
<a href="/api/auth/login">Usar el acceso habitual</a>
</main></html>`,{headers});
}
