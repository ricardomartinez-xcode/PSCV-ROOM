import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (p: string) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const css = read("app/mobile-sections.css");
const shell = read("components/app-shell-v5.tsx");
const admin = read("components/admin-hub.tsx");

test("touch section styles follow the existing responsive shell", () => {
  assert.match(read("app/layout.tsx"), /import "\.\/touch\.css";\s*import "\.\/mobile-sections\.css";/);
  for (const section of ["calendarAgendaItem", "taskRowButton", "detailGrid", "materialCardV2", "professorCard", "attendanceRegisterTable", "attendanceInsightsTable", "groupViewCards", "settingsGrid", "adminTouchModules"]) {
    assert.ok(css.includes(section), section);
  }
  assert.match(css, /@media \(max-width:1100px\), \(pointer:coarse\) and \(max-width:1366px\)/);
  assert.match(css, /repeat\(auto-fit,minmax\(min\(100%,290px\),1fr\)\)/);
});

test("group edit opens the same form used for creating students", () => {
  assert.match(shell, /function editMember\(member: UiGroupMember\) \{\s*setMemberFormExpanded\(true\)/);
  assert.match(shell, /aria-expanded=\{memberFormExpanded\} aria-controls="group-member-editor"/);
  assert.match(shell, /id="group-member-editor" data-expanded=\{memberFormExpanded\} className="groupMemberForm" onSubmit=\{saveMember\}/);
  assert.match(css, /\.groupMemberForm\[data-expanded="false"\] \{ display:none; \}/);
});

test("touch admin launcher respects the same visible modules and navigates through the existing handler", () => {
  const launcher = admin.slice(admin.indexOf('<details className="adminTouchModules">'), admin.indexOf('<div className="adminExperienceLayout">'));
  assert.match(launcher, /visibleTabs\.some\(tab => tab\.id === item\.id\)/);
  assert.match(launcher, /navigateToAdminTab\(item\.id\)/);
  assert.match(launcher, /aria-current=\{activeTab === item\.id/);
});
