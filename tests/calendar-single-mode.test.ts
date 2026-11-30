import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const shell = readFileSync(new URL("../components/app-shell-v5.tsx", import.meta.url), "utf8");
const calendar = shell.slice(shell.indexOf("function Calendar({"), shell.indexOf("function TaskDetailScreen({"));
const css = readFileSync(new URL("../app/calendar-mobile-first.css", import.meta.url), "utf8");

test("calendar has exactly one mobile mode, with no duplicated agenda", () => {
  assert.match(shell, /title: "Calendario mensual"/);
  assert.doesNotMatch(shell, /title: "Calendario y agenda"/);
  assert.match(calendar, /className="calendarWorkspace adaptiveCalendar showMobileMonth"/);
  assert.match(calendar, /className="calendarMobileMonthBoard"/);
  assert.match(calendar, /className="calendarMobileSelectedDay"/);
  assert.match(calendar, /selectedMobileDay\.dayTasks\.map/);
  assert.doesNotMatch(calendar, /calendarMobileAgenda|className="calendarMobileMode"|setMobileView|mobileView/);
  assert.doesNotMatch(css, /showMobileAgenda/);
});

test("tasks remain reachable and calendar keeps all day actions", () => {
  assert.match(shell, /activeNavTab === "tasks"/);
  assert.match(shell, /function TaskList\(/);
  assert.match(calendar, /onClick=\{\(\) => setSelectedMobileDate\(key\)\}/);
  assert.match(calendar, /onCreateDate\(selectedMobileDateKey\)/);
  assert.match(calendar, /onClick=\{\(\) => selectCalendarTask\(task\.id\)\}/);
  assert.match(calendar, /setCursor\(new Date\(\)\)/);
  assert.match(calendar, /setCursor\(new Date\(year, month - 1, 15\)\)/);
});
