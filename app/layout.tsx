import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/providers";
import { PushNotificationsBootstrap } from "@/components/push-notifications-bootstrap";
import "./pscv.css";
import "./relnets-refresh.css";
import "./materials-explorer.css";
import "./calendar-responsive.css";
import "./material-admin-controls.css";
import "./schedule-grid.css";
import "./admin-experience.css";
import "./pscv-unified.css";
import "./pscv-mobile-usability.css";
import "./calendar-mobile-first.css";
import "./mobile-shell.css";
import "./room.css";
import "./touch.css";
import "./mobile-sections.css";

export const metadata: Metadata = {
  title: "PSCV Room · RelNets",
  description: "Panel moderno de tareas, materiales y calendario para psicología.",
  applicationName: "PSCV Room",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "PSCV Room",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icons/icon-512.png", type: "image/png", sizes: "512x512" },
      { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" }],
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#242642",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-MX">
      <body>
        <Providers>
          <PushNotificationsBootstrap>
            {children}
          </PushNotificationsBootstrap>
        </Providers>
      </body>
    </html>
  );
}
