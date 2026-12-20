import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const shell = readFileSync(new URL("../components/app-shell-v5.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../app/pscv-mobile-usability.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
const unified = readFileSync(new URL("../app/pscv-unified.css", import.meta.url), "utf8");

test("responsive layer loads after existing unified workspace and retains zoom", () => {
  assert.match(layout, /import "\.\/pscv-unified\.css";\s*import "\.\/pscv-mobile-usability\.css";/);
  assert.match(layout, /width:\s*"device-width"/);
  assert.match(layout, /initialScale:\s*1/);
  assert.match(styles, /@media \(max-width: 760px\), \(hover: none\) and \(pointer: coarse\) and \(orientation: portrait\) and \(max-width: 1100px\)/);
  assert.match(styles, /@media \(max-width: 360px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(styles, /user-scalable\s*=\s*no|maximum-scale\s*:\s*1/);
});

test("task search remains visible and advanced filters expand without losing state", () => {
  assert.match(shell, /const \[advancedFiltersOpen, setAdvancedFiltersOpen\] = useState\(false\)/);
  assert.match(shell, /className="pscvTaskMainSearch"/);
  assert.match(shell, /aria-controls="pscv-task-advanced-filters"/);
  assert.match(shell, /aria-expanded=\{advancedFiltersOpen\}/);
  assert.match(shell, /onClick=\{\(\) => setAdvancedFiltersOpen\(\(current\) => !current\)\}/);
  assert.match(shell, /id="pscv-task-advanced-filters"/);
  assert.match(shell, /pscvTaskAdvancedFields/);
  assert.match(shell, /taskCourse !== "all"/);
  assert.match(shell, /setTaskTime\("all"\)/);
  assert.match(shell, /aria-live="polite"/);
  assert.match(styles, /\.taskListFilters\.pscvTaskAdvancedFields \{\s*display: none;/);
  assert.match(styles, /\.taskListFilters\.pscvTaskAdvancedFields\.isExpanded \{\s*display: grid;/);
});

test("task cards retain their functionality and increase text and tap target sizes", () => {
  assert.match(shell, /className="taskRowButton"/);
  assert.match(shell, /onClick=\{\(\) => onSelect\(task\.id\)\}/);
  assert.match(shell, /onClick=\{\(\) => onDone\(task\.id\)\}/);
  assert.match(shell, /className="taskMarkLabel">Marcar entregada/);
  assert.match(styles, /\.taskListWorkspace \.rowMain strong \{[\s\S]*?font-size: 18px;/);
  assert.match(styles, /\.taskListWorkspace \.taskRowButton \{[\s\S]*?min-height: 72px;/);
  assert.match(styles, /\.taskListWorkspace \.dataRow \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(styles, /\.taskListWorkspace \.miniAction \{[\s\S]*?min-height: 44px;/);
  assert.match(styles, /\.pscvTaskMainSearch input \{[\s\S]*?font-size: 16px;/);
});

test("all principal workspaces receive mobile styles without API changes", () => {
  for (const name of [
    "workbenchOverview", "adaptiveCalendar", "libraryShell", "attendancePage",
    "groupScreen", "settingsScreen", "adminExperience", "scheduleScreen",
    "bottomNav", "topAppBar",
  ]) assert.ok(styles.includes(".pscvUnifiedWorkspace ." + name), "missing " + name);
  assert.match(styles, /\.workbenchOverview\.compact \{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /\.libraryToolbar \{ display: grid; grid-template-columns: minmax\(0,1fr\);/);
  assert.match(styles, /\.pscvInlineCreate \{\s*display: none;/);
  assert.match(shell, /canViewAttendance=\{capabilities\.canViewAttendance\}/);
  assert.match(shell, /<MaterialLibrary previewSize=/);
  assert.match(shell, /<AdminHub/);
  assert.match(unified, /pscvUnifiedWorkspace/);
});

test("mobile forms meet touch sizes, retain browser zoom and accessibility", () => {
  assert.match(styles, /--mobile-touch: 44px/);
  assert.match(styles, /\.pscvTaskQuickFilters button \{[\s\S]*?min-height: 44px;/);
  assert.match(styles, /\.pscvSectionPrimary,[\s\S]*?min-height: 47px;/);
  assert.match(styles, /\.bottomNav button,[\s\S]*?min-height: 56px;/);
  assert.match(styles, /\.attendanceStatusButtons button \{ min-height: 44px;/);
  assert.match(styles, /\.libraryToolbar :is\(input, select\) \{ min-height: 48px; font-size: 16px;/);
  assert.doesNotMatch(styles, /touch-action:\s*none|user-select:\s*none/);
});

test("task creation, editing and detail screens remain readable on iPhone", () => {
  assert.match(styles, /\.taskDetailScreen \{[\s\S]*?min-height: 0;/);
  assert.match(styles, /\.detailToolbarTitle strong \{[\s\S]*?white-space: normal;/);
  assert.match(styles, /\.detailToolbarActions :is\(a,button\) \{[\s\S]*?min-height: 45px;/);
  assert.match(styles, /\.taskCreateModal \{[\s\S]*?max-height: calc\(100dvh - 32px - env\(safe-area-inset-bottom\)\)/);
  assert.match(styles, /\.taskCreateForm,[\s\S]*?grid-template-columns: minmax\(0,1fr\)/);
  assert.match(styles, /\.taskCreateForm :is\(input:not\(\[type="checkbox"\]\),select,textarea\),[\s\S]*?font-size: 16px;/);
  assert.match(shell, /className="taskCreateModal"/);
  assert.match(shell, /className="taskDetailScreen"/);
});
