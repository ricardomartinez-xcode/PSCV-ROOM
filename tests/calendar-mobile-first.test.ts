import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { selectMobileCalendarDate } from "../lib/mobile-calendar-selection.ts";

const source = readFileSync(new URL("../components/app-shell-v5.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/calendar-mobile-first.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");

test("selection stays on tapped date and falls back to today when month matches", () => {
  assert.equal(selectMobileCalendarDate({
    year: 2026, month: 10, selectedDate: "2026-11-23", today: "2026-11-30",
    firstActivityDate: "2026-11-02",
  }), "2026-11-23");
  assert.equal(selectMobileCalendarDate({
    year: 2026, month: 10, selectedDate: null, today: "2026-11-30",
    firstActivityDate: "2026-11-02",
  }), "2026-11-30");
  assert.equal(selectMobileCalendarDate({
    year: 2026, month: 11, selectedDate: "2026-11-30", today: "2026-11-30",
    firstActivityDate: "2026-12-10",
  }), "2026-12-10");
  assert.equal(selectMobileCalendarDate({
    year: 2027, month: 0, selectedDate: "2026-12-31", today: "2026-11-30",
  }), "2027-01-01");
});

test("month selector uses true interactive date buttons, no tiny event tiles", () => {
  assert.match(source, /className="calendarMobileMonthBoard"/);
  assert.match(source, /className="calendarMobileMonthGrid"/);
  assert.match(source, /className=\{\["calendarMobileDayButton"/);
  assert.match(source, /aria-pressed=\{key === selectedMobileDateKey\}/);
  assert.match(source, /onClick=\{\(\) => setSelectedMobileDate\(key\)\}/);
  assert.match(source, /selectedMobileDay\.dayTasks\.map/);
  assert.match(source, /No hay actividades para este día/);
  assert.match(source, /onCreateDate\(selectedMobileDateKey\)/);
  assert.match(source, /selectCalendarTask\(task\.id\)/);
  assert.match(source, /calendarMonthSurface/);
  assert.match(source, /showMobileMonth/);
  assert.doesNotMatch(source, /showMobileAgenda/);
});

test("calendar covers phones and touch tablets in both orientations and preserves desktop", () => {
  assert.match(layout, /import "\.\/pscv-mobile-usability\.css";\s*import "\.\/calendar-mobile-first\.css";/);
  assert.match(css, /\.calendarMobileMonthBoard,[\s\S]*?\.calendarMobileViewLabel \{ display: none; \}/);
  assert.match(css, /@media \(max-width: 1100px\), \(pointer: coarse\) and \(max-width: 1366px\)/);
  assert.match(css, /\.adaptiveCalendar\.showMobileMonth \.calendarMonthSurface \{\s*display: none;/);
  assert.match(css, /\.adaptiveCalendar\.showMobileMonth \.calendarMobileMonthBoard \{\s*display: grid;/);
  assert.doesNotMatch(css, /showMobileAgenda/);
});

test("date chooser and detail panel meet mobile legibility and touch requirements", () => {
  assert.match(css, /grid-template-columns: repeat\(7, minmax\(44px, 1fr\)\)/);
  assert.match(css, /min-width: 326px/);
  assert.match(css, /\.calendarMobileDayButton \{[\s\S]*?min-height: 62px;/);
  assert.match(css, /\.calendarMobileDayNumber \{[\s\S]*?font-size: 19px;/);
  assert.match(css, /\.calendarMobileMonthScroll \{[\s\S]*?overflow-x: auto;/);
  assert.match(css, /\.calendarMobileSelectedDayHead h3 \{[\s\S]*?font-size: 19px;/);
  assert.match(css, /\.calendarAgendaItem strong \{[\s\S]*?font-size: 16px;/);
  assert.match(css, /\.calendarMobileDayButton \{[\s\S]*?min-height: 62px;/);
  assert.doesNotMatch(source, /className="calendarMobileMode"/);
  assert.match(css, /\.calendarDayDialog > header button \{[\s\S]*?min-height: 44px;/);
  assert.doesNotMatch(css, /user-select:\s*none|touch-action:\s*none|maximum-scale/);
});

test("touch layouts keep a monthly calendar with day navigation and an adjacent tablet panel", () => {
  const touch = readFileSync(new URL("../app/touch.css", import.meta.url), "utf8");
  assert.match(layout, /import "\.\/room\.css";\s*import "\.\/touch\.css";/);
  assert.match(source, /aria-label="Día anterior"/);
  assert.match(source, /aria-label="Día siguiente"/);
  assert.match(source, /setSelectedMobileDate\(nextBusyDate.key\)/);
  assert.match(touch, /\.calendarMobileSelectedDay \{ grid-column: 3; grid-row: 1\/3/);
  assert.match(touch, /grid-template-columns: repeat\(7,minmax\(0,1fr\)\)/);
  assert.match(touch, /\.touchTimetable \+ \.weeklySchedule/);
  assert.doesNotMatch(touch, /touch-action:\s*none|user-scalable=no|zoom:\s*\d/);
});
