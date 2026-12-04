import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";

test("local founder workspace is served from the application root", async () => {
  const app = buildApiApp({ async checkReadiness() { return true; } });
  try {
    const response = await app.inject({ method: "GET", url: "/" });
    assert.equal(response.statusCode, 200);
    assert.match(response.headers["content-type"] ?? "", /text\/html/);
    assert.match(response.body, /Founder workspace/);
    assert.match(response.body, /Project portfolio/);
    assert.match(response.body, /AI workforce/);
    assert.match(response.body, /localStorage/);
    assert.match(response.body, /Import backup/);
    assert.match(response.body, /company-os-backup-v1/);
    assert.match(response.body, /data-edit-project/);
    assert.match(response.body, /data-edit-task/);
    assert.match(response.body, /Due date/);
    assert.match(response.body, /CEO decisions/);
    assert.match(response.body, /data-decision-action/);
    assert.match(response.body, /Plans &amp; reviews|Plans & reviews/);
    assert.match(response.body, /data-plan-action/);
    assert.match(response.body, /data-edit-person/);
    assert.match(response.body, /name="reportsTo"/);
    assert.match(response.body, /name="managerProfileId"/);
    assert.match(response.body, /departmentSummary/);
    assert.match(response.body, /Professional role charter/);
    assert.match(response.body, /competencyLimits/);
    assert.match(response.body, /qualityStandards/);
    assert.match(response.body, /successMeasures/);
    assert.match(response.body, /Charter incomplete/);
    assert.match(response.body, /Founder instruction \/ brief/);
    assert.match(response.body, /plans:Array\.isArray/);
    assert.match(response.body, /company-os-backup-v1/);
  } finally {
    await app.close();
  }
});
