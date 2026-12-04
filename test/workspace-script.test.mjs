import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("founder workspace loads its tested browser storage module", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /<script type="module">/);
  assert.match(html, /import \{ readWorkspaceState \} from "\.\/workspace-storage\.js";/);
  const storageModule = await import("../public/workspace-storage.js");
  assert.equal(typeof storageModule.readWorkspaceState, "function");
});

test("task editor defines a verifiable task contract and marks legacy tasks", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /name="deliverable" required/);
  assert.match(html, /name="acceptanceCriteria" required/);
  assert.match(html, /name="evidenceRequired" required/);
  assert.match(html, /function taskContractComplete\(t\)/);
  assert.match(html, /acceptanceCriteria:criteria/);
  assert.match(html, /Contract needed/);
});


test("founder workspace provides a date-aware daily operating queue", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /data-view="today"/);
  assert.match(html, /id="view-today"/);
  assert.match(html, /function renderToday\(\)/);
  assert.match(html, /todayOverdueList/);
  assert.match(html, /todayDueList/);
  assert.match(html, /todayReviewList/);
  assert.match(html, /todayBlockedList/);
  assert.match(html, /todayUnscheduledList/);
  assert.match(html, /localDateKey\(new Date\(\)\)/);
});


test("daily founder brief exports the live queue with an honest provenance statement", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /id="exportDailyBriefBtn"/);
  assert.match(html, /function exportDailyBrief\(\)/);
  assert.match(html, /Founder daily brief/);
  assert.match(html, /not an AI-generated assessment/);
  assert.match(html, /company-os-daily-brief-/);
});


test("founder workspace includes laptop and mobile touch-layout safeguards", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /env\(safe-area-inset-top\)/);
  assert.match(html, /scrollbar-width:none/);
  assert.match(html, /min-height:42px/);
  assert.match(html, /font-size:16px;min-height:42px/);
  assert.match(html, /max-height:92dvh/);
  assert.match(html, /align-items:flex-end;padding:0/);
});


test("workspace save reports browser storage failures instead of silently claiming persistence", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /function save\(\)[\s\S]*?localStorage\.setItem\(KEY,JSON\.stringify\(state\)\)[\s\S]*?catch\(error\)/);
  assert.match(html, /could not be saved to this browser/);
});

test("backup restore validates record structure and creates a pre-restore safety backup", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /function validateBackup\(backup\)/);
  assert.match(html, /company-os-backup-v1/);
  assert.match(html, /Invalid .* record at row/);
  assert.match(html, /company-os-pre-restore-safety-/);
  assert.match(html, /A downloadable backup of the current workspace will be created first/);
  assert.match(html, /storageRecoveryNotice/);
  assert.match(html, /Export original saved data/);
  assert.match(html, /Workspace storage is in recovery mode/);
  assert.match(html, /Restore was not saved because browser storage failed/);
});


test("approved planning briefs create unassigned task drafts with accountable managers and missing contracts", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /accountableManagerProfileId:manager\.id/);
  assert.match(html, /assignee:""/);
  assert.match(html, /executionReadiness:"needs_contract"/);
  assert.match(html, /Each task must receive a deliverable, acceptance criteria and evidence requirement before execution/);
  assert.match(html, /Accountable manager:/);
});

test("tasks without complete contracts cannot move into execution, review or done", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /value="in_progress"/);
  assert.equal((html.match(/value="review" disabled/g) || []).length, 2);
  assert.equal((html.match(/value="done" disabled/g) || []).length, 2);
  assert.match(html, /!taskContractComplete\(t\)/);
  assert.match(html, /This task is not ready to execute/);
});


test("founder overview rolls up portfolio risks and pending CEO decisions", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /id="portfolioSignals"/);
  assert.match(html, /id="portfolioAttentionProjects"/);
  assert.match(html, /id="portfolioPendingDecisions"/);
  assert.match(html, /function renderPortfolioSnapshot\(\)/);
  assert.match(html, /Overdue open tasks/);
  assert.match(html, /Incomplete task contracts/);
  assert.match(html, /Pending CEO decisions/);
  assert.match(html, /state\.decisions\.filter\(function\(d\)\{return d\.status==="pending";\}\)/);
  assert.match(html, /No flagged active projects/);
});

test("project detail view shows only existing project, task and planning records", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /id="view-project-detail"/);
  assert.match(html, /data-open-project=/);
  assert.match(html, /function renderProjectDetail\(\)/);
  assert.match(html, /state\.tasks\.filter\(function\(t\)\{return t\.projectId===project\.id;\}\)/);
  assert.match(html, /state\.plans\.filter\(function\(p\)\{return p\.projectId===project\.id;\}\)/);
  assert.match(html, /projectDetailNewTask/);
  assert.match(html, /Project tasks/);
  assert.match(html, /Planning briefs/);
  assert.match(html, /not a delivery forecast/);
});

test("project portfolio cards expose deterministic work-health signals from local tasks", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /function projectHealth\(project\)/);
  assert.match(html, /var overdue=open\.filter/);
  assert.match(html, /var blocked=open\.filter/);
  assert.match(html, /var contractNeeded=open\.filter/);
  assert.match(html, /var unassigned=open\.filter/);
  assert.match(html, /Needs attention/);
  assert.match(html, /Setup incomplete/);
  assert.match(html, /No flagged issues/);
  assert.match(html, /Overdue .*Blocked .*Contract needed .*Unassigned/);
});


test("workspace navigation and modal interactions include keyboard and assistive-technology basics", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /class="skip-link" href="#mainContent"/);
  assert.match(html, /id="mainContent" tabindex="-1"/);
  assert.match(html, /aria-label="Primary navigation"/);
  assert.match(html, /setAttribute\("aria-current","page"\)/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /role="dialog" aria-modal="true" aria-labelledby="modalTitle"/);
  assert.match(html, /e\.key==="Escape"/);
  assert.match(html, /if\(e.key==="Tab"\)/);
  assert.match(html, /modalReturnFocus\.focus\(\)/);
});

test("founder workspace exposes a global task-capture action", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /data-action="new-task">＋ Capture work/);
});


test("founder overview rows open the exact project and task and route pending decisions to review", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /overviewProjects[\s\S]*?data-open-project=/);
  assert.match(html, /overviewTasks[\s\S]*?data-edit-task=/);
  assert.match(html, /portfolioAttentionProjects[\s\S]*?data-open-project=/);
  assert.match(html, /portfolioPendingDecisions[\s\S]*?data-go="decisions"/);
  assert.match(html, /aria-label="Open project /);
  assert.match(html, /aria-label="Open task /);
  assert.match(html, /aria-label="Review decision /);
});


test("local task status controls cannot claim review or completion without evidence and independent review", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.equal((html.match(/value="review" disabled/g) || []).length, 2);
  assert.equal((html.match(/value="done" disabled/g) || []).length, 2);
  assert.match(html, /if\(el\.value==="review"\|\|el\.value==="done"\)/);
  assert.match(html, /Evidence verification and independent review must be implemented first/);
  assert.match(html, /if\(el\.value==="in_progress"&&!taskContractComplete\(t\)\)/);
});


test("workforce profiles define explicit levels and machine-readable capabilities", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /name="roleLevel"/);
  assert.match(html, /name="capabilities"/);
  assert.match(html, /function profileRoleLevel\(p\)/);
  assert.match(html, /function profileCapabilities\(p\)/);
  assert.match(html, /profileCapabilities\(p\)\.length>0/);
  assert.match(html, /Capabilities must use lowercase letters, numbers and hyphens/);
  assert.match(html, /Declared machine-readable capabilities/);
});
