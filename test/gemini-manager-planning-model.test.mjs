import test from "node:test";
import assert from "node:assert/strict";
import { GeminiManagerPlanningModel } from "../src/infrastructure/ai/gemini-manager-planning-model.ts";

const input = {
  companyGoal: "Ship the first secure Company OS release",
  constraints: "Do not deploy to production without CEO approval.",
  project: { id: "project-secret-id", key: "company-os", name: "AI Company OS" },
  manager: { id: "manager-profile", principalId: "private-principal-id", departmentId: "executive", title: "Founder", mission: "Lead company planning", competencyLimits: "No unapproved production actions", decisionRights: "May propose and review", successMeasures: "Evidence-backed plans", level: "executive", status: "active", capabilities: ["company-planning"] },
  existingTasks: [{ id: "existing-task", title: "Existing API foundation", status: "done" }],
  workforce: [
    { id: "manager-profile", principalId: "private-principal-id", departmentId: "executive", title: "Founder", mission: "Lead company planning", competencyLimits: "No unapproved production actions", decisionRights: "May propose and review", successMeasures: "Evidence-backed plans", level: "executive", status: "active", capabilities: ["company-planning"] },
    { id: "engineer-profile", principalId: "private-agent-id", departmentId: "engineering", title: "Software Engineer", mission: "Implement assigned work", competencyLimits: "No production deployment", decisionRights: "Choose implementation details within acceptance criteria", successMeasures: "Reviewed code and passing tests", level: "specialist", status: "active", capabilities: ["typescript", "testing"] },
  ],
};
const workItems = [{
  id: "build-api", title: "Build API", departmentId: "engineering",
  accountableManagerProfileId: "manager-profile", assignedSpecialistProfileId: "engineer-profile",
  requiredCapability: "typescript", deliverable: "Tested API",
  acceptanceCriteria: ["API tests pass"], evidenceRequirement: "Test report",
  dependencies: [], riskLevel: "medium", requiresCeoApproval: false,
}];
function response(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

test("Gemini manager planner sends only bounded non-principal workforce context and validates JSON envelope", async () => {
  let captured;
  const model = new GeminiManagerPlanningModel({
    apiKey: "test-secret", model: "gemini-test-model",
    fetchImplementation: async (url, init) => {
      captured = { url, init };
      return response({ candidates: [{ content: { parts: [{ text: JSON.stringify({ workItems, ignored: "drop this" }) }] } }] });
    },
  });
  const result = await model.proposeWorkItems(input);
  assert.deepEqual(result, { workItems });
  assert.equal(captured.init.headers["x-goog-api-key"], "test-secret");
  assert.equal(captured.url.includes("test-secret"), false);
  const prompt = JSON.parse(captured.init.body).contents[0].parts[0].text;
  assert.equal(prompt.includes("private-principal-id"), false);
  assert.equal(prompt.includes("private-agent-id"), false);
  assert.equal(prompt.includes("project-secret-id"), false);
  assert.equal(prompt.includes("activeDepartmentIds"), true);
  assert.equal(prompt.includes("Never turn an assumption into a factual statement."), true);
  assert.equal(prompt.includes("return a proposal with an empty workItems array"), true);
  assert.equal(prompt.includes("Existing API foundation"), true);
  assert.equal(JSON.parse(captured.init.body).generationConfig.responseMimeType, "application/json");
});

test("Gemini manager planner rejects malformed or unbounded work plans", async () => {
  const model = new GeminiManagerPlanningModel({
    apiKey: "test-secret", model: "gemini-test-model",
    fetchImplementation: async () => response({ candidates: [{ content: { parts: [{ text: JSON.stringify({ workItems: [] }) }] } }] }),
  });
  await assert.rejects(model.proposeWorkItems(input), /incomplete or unbounded/);
});

test("Gemini manager planner does not expose provider response bodies", async () => {
  const model = new GeminiManagerPlanningModel({
    apiKey: "test-secret", model: "gemini-test-model",
    fetchImplementation: async () => new Response("private provider response", { status: 429 }),
  });
  await assert.rejects(model.proposeWorkItems(input), /HTTP 429/);
});

test("Gemini manager planner requires explicit model and HTTPS endpoint", () => {
  assert.throws(() => new GeminiManagerPlanningModel({ apiKey: "x", model: "" }), /model ID/);
  assert.throws(() => new GeminiManagerPlanningModel({ apiKey: "x", model: "gemini-test", baseUrl: "http://example.com" }), /HTTPS/);
});
