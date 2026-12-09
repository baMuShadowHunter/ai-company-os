import test from "node:test";
import assert from "node:assert/strict";
import { GeminiWorkforceRoleDesignModel } from "../src/infrastructure/ai/gemini-workforce-role-design-model.ts";

const charter = {
  mission: "Research and validate technical options.",
  expertise: "Technical research and evidence synthesis.",
  competencyLimits: "Cannot approve spending or deploy systems.",
  deliverables: "Evidence-backed research briefs.",
  qualityStandards: "Cited, reproducible findings.",
  decisionRights: "May choose research methods within an assigned task.",
  successMeasures: "Accepted briefs with traceable sources.",
  capabilities: ["technical-research", "evidence-synthesis"],
};
const input = {
  taskTitle: "Evaluate database options",
  taskDescription: "Compare options for the company platform.",
  businessReason: "Select a maintainable database foundation.",
  departmentId: "engineering",
  requiredCapabilities: ["technical-research", "evidence-synthesis"],
  existingProfiles: [],
};

function response(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

test("Gemini adapter sends the API key in a header and validates the proposed charter", async () => {
  let captured;
  const model = new GeminiWorkforceRoleDesignModel({
    apiKey: "test-secret",
    model: "gemini-test-model",
    fetchImplementation: async (url, init) => {
      captured = { url, init };
      return response({ candidates: [{ content: { parts: [{ text: JSON.stringify({
        title: "Technical Research Specialist", roleLevel: "specialist", charter,
      }) }] } }] });
    },
  });
  const result = await model.proposeRole(input);
  assert.equal(result.title, "Technical Research Specialist");
  assert.equal(result.roleLevel, "specialist");
  assert.deepEqual(result.charter.capabilities, input.requiredCapabilities);
  assert.equal(captured.url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-test-model:generateContent");
  assert.equal(captured.init.headers["x-goog-api-key"], "test-secret");
  assert.equal(captured.url.includes("test-secret"), false);
  assert.equal(JSON.parse(captured.init.body).generationConfig.responseMimeType, "application/json");
});

test("Gemini adapter rejects incomplete or capability-mismatched output", async () => {
  const model = new GeminiWorkforceRoleDesignModel({
    apiKey: "test-secret", model: "gemini-test-model",
    fetchImplementation: async () => response({ candidates: [{ content: { parts: [{ text: JSON.stringify({
      title: "Research Specialist", roleLevel: "specialist",
      charter: { ...charter, capabilities: ["technical-research"] },
    }) }] } }] }),
  });
  await assert.rejects(model.proposeRole(input), /omits required capabilities/);
});

test("Gemini adapter does not expose provider response bodies in errors", async () => {
  const model = new GeminiWorkforceRoleDesignModel({
    apiKey: "test-secret", model: "gemini-test-model",
    fetchImplementation: async () => new Response("sensitive provider payload", { status: 429 }),
  });
  await assert.rejects(model.proposeRole(input), /HTTP 429/);
});

test("Gemini adapter requires an explicit model and valid HTTPS endpoint", () => {
  assert.throws(() => new GeminiWorkforceRoleDesignModel({ apiKey: "x", model: "" }), /model ID/);
  assert.throws(() => new GeminiWorkforceRoleDesignModel({ apiKey: "x", model: "gemini-test", baseUrl: "http://example.com" }), /HTTPS/);
});
