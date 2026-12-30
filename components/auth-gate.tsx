"use client";

import type { ReactNode } from "react";
import { ArrowRight, LoaderCircle, RefreshCw } from "lucide-react";
import { useAuthSession } from "@/components/auth-session-provider";
import { ACCESS_LOGIN_PATH } from "@/lib/auth-permissions";

export function AuthGate({ children }: { children: ReactNode }) {
  const { profile, loading, error, status, refreshSession } = useAuthSession();
  if (profile && !loading) return <>{children}</>;

  // Cloudflare Access verifies identity. PSCV still requires an active profile.
  function restartAccess() {
    window.location.assign(ACCESS_LOGIN_PATH);
  }

  const denied = status === 403;
  const unavailable = status !== 401 && !denied && Boolean(error || (status && status >= 400));
  return (
    <main className="roomEntry">
      <section className="entryPanel" aria-labelledby="entryTitle">
        <div className="entryBrand">
          <img src="/icon.svg" width="54" height="54" alt="" />
          <div>PSCV Room<small>RelNets · Psicología</small></div>
        </div>
        <div aria-live="polite" aria-busy={loading}>
          <h1 id="entryTitle">{loading ? "Verificando acceso institucional" : denied ? "Perfil sin acceso" :
            unavailable ? "No pudimos abrir tu sesión" : "Tu espacio académico"}</h1>
          {loading ? <LoaderCircle className="entrySpinner" size={30} aria-hidden="true" /> : (
            <>
              <p>{denied ? "Tu cuenta no tiene un perfil activo en PSCV Room. Solicita acceso a tu administrador o usa otra cuenta." :
                unavailable ? "Revisa tu conexión e intenta de nuevo. Si el problema continúa, contacta a tu administrador." :
                "Consulta tus próximas entregas, revisa tu horario y encuentra los materiales de cada materia."}</p>
              {unavailable ? (
                <button className="entryPrimary" type="button" onClick={() => void refreshSession()}>
                  Reintentar <ArrowRight size={20} aria-hidden="true" />
                </button>
              ) : (
                <a className="entryPrimary" href={ACCESS_LOGIN_PATH}>
                  {denied ? "Volver a iniciar acceso" : "Iniciar sesión"}
                  <ArrowRight size={20} aria-hidden="true" />
                </a>
              )}
              <a className="entrySecondary" href="/api/auth/pilot">Iniciar sesión con RelNets ID</a>
              <button className="entrySecondary" type="button" onClick={unavailable ? restartAccess : () => void refreshSession()}>
                <RefreshCw size={16} aria-hidden="true" /> {unavailable ? "Iniciar sesión" : "Verificar sesión de nuevo"}
              </button>
            </>
          )}
        </div>
        <small>Acceso exclusivo para la comunidad de PSCV Room</small>
      </section>
      <div className="entryArt" aria-hidden="true">
        <div className="entrySun" /><div className="entryHill" /><div className="entryArch" />
        <div className="entryBook" /><div className="entryBook second" />
      </div>
    </main>
  );
}
