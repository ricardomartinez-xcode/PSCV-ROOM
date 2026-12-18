import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const css = read("app/room-phone.css");
const shell = read("components/app-shell-v5.tsx");
const library = read("components/material-library.tsx");

test("phone keeps four primary slots and links the More button to the same authorized drawer", () => {
  assert.match(css, /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /bottomNav \.roomSecondaryNav \{ display: none/);
  assert.match(shell, /className="roomMoreNav"[\s\S]*?aria-controls="pscv-navigation-drawer"/);
  assert.match(shell, /<RoomLinks \{\.\.\.\{ active, canViewCompleted, canManageGroup, canViewAttendance, canAccessAdmin/);
});

test("phone schedule and document filters reflow without removing the desktop controls", () => {
  assert.match(shell, /scheduleTableWrap[\s\S]*?roomScheduleAgenda/);
  assert.match(css, /\.weeklySchedule \.scheduleTableWrap \{ display: none/);
  assert.match(library, /aria-controls="library-filter-fields library-type-filters"/);
  assert.match(css, /data-mobile-filters="closed"\] \+ \.libraryTypeFilters \{ display: none/);
  assert.match(css, /materialsExplorer \{ margin: 12px 14px; padding: 0; width: auto/);
  assert.match(css, /materialActions a \{\s+flex:[^\n]+min-height: 48px/);
});
