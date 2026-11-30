import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const shell = readFileSync(new URL("../components/app-shell-v5.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/mobile-shell.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
const drawer = shell.slice(shell.indexOf("function Drawer({"), shell.indexOf("function NotificationTray({"));

test("mobile navigation uses a shared final stylesheet and readable touch targets", () => {
  assert.match(layout, /import "\.\/calendar-mobile-first\.css";\s*import "\.\/mobile-shell\.css";/);
  assert.match(layout, /width: "device-width",\s*initialScale: 1/);
  assert.match(css, /--mobile-touch: 48px/);
  assert.match(css, /--mobile-heading: 1.5rem/);
  assert.match(css, /grid-auto-columns: minmax\(0,1fr\)/);
  assert.match(css, /bottomNav\.adminBottomNav \{ grid-template-columns: none; \}/);
  assert.match(css, /width: 26px; height: 26px/);
  assert.match(css, /env\(safe-area-inset-top\)/);
  assert.doesNotMatch(css, /\bzoom\s*:|maximum-scale|touch-action:\s*none/);
});

test("drawer is proportional to phone width with close, role-aware groups and account controls", () => {
  assert.match(css, /width: 82vw !important/);
  assert.match(css, /width: 88vw !important/);
  assert.match(css, /\.drawerItem \{[\s\S]*?min-height: 54px/);
  assert.match(css, /\.drawerNav \{[\s\S]*?overflow-y: auto/);
  assert.match(drawer, /id="pscv-navigation-drawer"/);
  assert.match(drawer, /aria-label="Cerrar navegación"\s*data-dialog-autofocus onClick=\{onClose\}/);
  assert.match(drawer, /useContainedDialogFocus\(open, drawerRef, onClose\)/);
  assert.match(drawer, /canManageGroup \|\| canAccessAdmin/);
  for (const label of ["Académico", "Administración", "Mi cuenta", "Preferencias", "Cerrar sesión"]) assert.ok(drawer.includes(label));
  assert.doesNotMatch(drawer, /sourceLabel|Cloudflare Access/);
  assert.match(drawer, /onClick=\{onSignOut\}/);
});

test("calendar shows dates first on mobile, with an optional summary and one visible create action", () => {
  assert.match(shell, /data-section=\{tab\}/);
  assert.match(shell, /<Calendar tasks=\{visibleTasks\}[\s\S]*?\/>\s*<details className="calendarSummaryDisclosure">/);
  assert.match(shell, /<div className="calendarDesktopOverview">/);
  assert.match(css, /\.calendarDesktopOverview \{ display: none; \}/);
  assert.match(css, /\.calendarSummaryDisclosure \{ display: block; \}/);
  assert.match(css, /data-section="calendar"\] \.pscvSectionPrimary \{ display: none; \}/);
  assert.match(shell, /onCreateDate\(selectedMobileDateKey\)/);
  assert.match(shell, /\{dayTasks.length \? dayTasks.length : ""\}/);
  assert.match(css, /calendarMobileDayButton\.hasActivities \.calendarMobileDayCount/);
  assert.match(shell, /aria-label=\{.+dayTasks\.length.+actividad/);
});
