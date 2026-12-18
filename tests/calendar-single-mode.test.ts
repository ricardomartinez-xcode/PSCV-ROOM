import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const shell = readFileSync(new URL("../components/app-shell-v5.tsx", import.meta.url), "utf8");
const calendar = shell.slice(shell.indexOf("function Calendar({"), shell.indexOf("function TaskDetailScreen({"));
const css = readFileSync(new URL("../app/room-phone.css", import.meta.url), "utf8");

test("phone shows one calendar mode at a time and desktop keeps the month grid", () => {
  assert.match(shell, /title: "Calendario mensual"/);
  assert.doesNotMatch(shell, /title: "Calendario y agenda"/);
  assert.match(calendar, /className="calendarWorkspace adaptiveCalendar showMobileMonth"/);
  assert.match(calendar, /className="calendarMobileMonthBoard"/);
  assert.match(calendar, /className="calendarMobileSelectedDay"/);
  assert.match(calendar, /selectedMobileDay\.dayTasks\.map/);
  assert.match(calendar, /useState<"agenda" \| "month">\("agenda"\)/);
  assert.match(calendar, /aria-pressed=\{mobileView === "month"\}/);
  assert.match(css, /data-mobile-calendar-view="agenda"[^\n]*calendarMobileMonthBoard[\s\S]*?display: none/);
  assert.match(css, /data-mobile-calendar-view="month"[^\n]*calendarMobileMonthBoard[^\n]*display: block/);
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
