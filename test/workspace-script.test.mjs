import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

test("founder workspace inline JavaScript parses successfully", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const start = html.indexOf("<script>");
  const end = html.indexOf("</script>", start);
  assert.ok(start >= 0 && end > start, "expected one inline workspace script");
  assert.doesNotThrow(() => new Script(html.slice(start + 8, end), { filename: "public/index.html" }));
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
