import type { ManagerPlanningModelPort } from "../../application/planning/manager-planning-service.ts";

export interface GeminiManagerPlanningConfig {
  readonly apiKey: string;
  readonly model: string;
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImplementation?: typeof fetch;
}
interface GeminiGenerateResponse {
  readonly candidates?: readonly {
    readonly content?: { readonly parts?: readonly { readonly text?: string }[] };
    readonly finishReason?: string;
  }[];
  readonly promptFeedback?: { readonly blockReason?: string };
}
const MAX_TIMEOUT_MS = 60_000;
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * Gemini proposes a bounded manager work plan only. The application validates
 * every profile, capability, department, dependency and CEO approval gate
 * before persisting a draft; this adapter cannot execute or approve work.
 */
export class GeminiManagerPlanningModel implements ManagerPlanningModelPort {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly request: typeof fetch;

  constructor(config: GeminiManagerPlanningConfig) {
    if (!config || typeof config.apiKey !== "string" || !config.apiKey.trim()) {
      throw new TypeError("A Gemini API key is required.");
    }
    if (typeof config.model !== "string" || !/^[a-zA-Z0-9._-]{1,100}$/.test(config.model)) {
      throw new TypeError("An explicit valid Gemini model ID is required.");
    }
    const baseUrl = config.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta";
    let parsed: URL;
    try { parsed = new URL(baseUrl); } catch { throw new TypeError("Gemini API base URL must be valid."); }
    if (parsed.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)) {
      throw new TypeError("Gemini API must use HTTPS.");
    }
    const timeoutMs = config.timeoutMs ?? 30_000;
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > MAX_TIMEOUT_MS) {
      throw new TypeError("Gemini timeout must be between 1000 and 60000 milliseconds.");
    }
    this.apiKey = config.apiKey.trim();
    this.model = config.model;
    this.baseUrl = parsed.toString().replace(/\/$/, "");
    this.timeoutMs = timeoutMs;
    this.request = config.fetchImplementation ?? fetch;
  }

  async proposeWorkItems(input: Parameters<ManagerPlanningModelPort["proposeWorkItems"]>[0]): Promise<unknown> {
    if (input.workforce.length > 100) throw new Error("The workforce snapshot exceeds the bounded planning context.");
    if (input.existingTasks.length > 200) throw new Error("The existing task snapshot exceeds the bounded planning context.");
    const workforce = input.workforce.map(profile => ({
      id: profile.id,
      departmentId: profile.departmentId,
      level: profile.level,
      status: profile.status,
      capabilities: profile.capabilities,
      title: profile.title,
      mission: profile.mission,
      competencyLimits: profile.competencyLimits,
      decisionRights: profile.decisionRights,
      successMeasures: profile.successMeasures,
    }));
    const activeDepartmentIds = [...new Set(workforce.filter(profile => profile.status === "active").map(profile => profile.departmentId))].sort();
    const prompt = [
      "You are an AI department manager preparing a proposed work plan for a company operating system.",
      "Return one JSON object only: { \"workItems\": [...] }. No markdown, explanation or extra top-level keys.",
      "Each work item must contain: id, title, departmentId, accountableManagerProfileId, assignedSpecialistProfileId, requiredCapability, deliverable, acceptanceCriteria, evidenceRequirement, dependencies, riskLevel, requiresCeoApproval.",
      "Use only profile IDs and department IDs from the supplied context. departmentId must be one of activeDepartmentIds. Follow each profile charter and the manager decisionRights/competencyLimits; never broaden authority.",
      "accountableManagerProfileId must identify an active executive or manager. assignedSpecialistProfileId must identify an active specialist whose declared capabilities include requiredCapability.",
      "Use unique stable kebab-case work-item IDs. Dependencies must refer only to other work-item IDs in this same proposal and must be acyclic.",
      "Every item needs at least one measurable acceptance criterion and a concrete evidence requirement.",
      "riskLevel must be low, medium or high. High-risk items must set requiresCeoApproval=true. Any item involving security, money, personal data, external publication, destructive changes or production deployment must require CEO approval.",
      "Do not duplicate existing tasks listed in the context. Do not invent project facts, workforce capabilities, identities, permissions, tools, credentials, deadlines or existing work. Never turn an assumption into a factual statement. If required context is missing or ambiguous, return a proposal with an empty workItems array; the application will reject the empty proposal and save nothing until a human supplies the missing facts. Do not manufacture placeholder tasks or hide uncertainty inside deliverables or acceptance criteria.",
      "This is a proposal only. Do not execute tasks, create employees, approve requests, change permissions or claim work has been completed.",
      JSON.stringify({
        companyGoal: input.companyGoal,
        constraints: input.constraints,
        project: { key: input.project.key, name: input.project.name },
        manager: { id: input.manager.id, departmentId: input.manager.departmentId, title: input.manager.title, level: input.manager.level, mission: input.manager.mission, competencyLimits: input.manager.competencyLimits, decisionRights: input.manager.decisionRights, successMeasures: input.manager.successMeasures, capabilities: input.manager.capabilities },
        activeDepartmentIds,
        workforce,
        existingTasks: input.existingTasks,
      }),
    ].join("\n");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.request(
        `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`,
        {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": this.apiKey },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", maxOutputTokens: 8192, temperature: 0.1 },
          }),
          signal: controller.signal,
        },
      );
      if (!response.ok) throw new Error(`Gemini manager planning request failed with HTTP ${response.status}.`);
      const payload = await response.json() as GeminiGenerateResponse;
      const text = payload.candidates?.[0]?.content?.parts?.map(part => part.text ?? "").join("").trim();
      if (!text) throw new Error(payload.promptFeedback?.blockReason
        ? "Gemini blocked the manager planning request."
        : "Gemini returned no manager planning content.");
      let proposed: unknown;
      try { proposed = JSON.parse(text); } catch { throw new Error("Gemini returned invalid JSON for manager planning."); }
      if (!isRecord(proposed) || !Array.isArray(proposed.workItems) ||
          proposed.workItems.length === 0 || proposed.workItems.length > 50) {
        throw new Error("Gemini returned an incomplete or unbounded manager work plan.");
      }
      return { workItems: proposed.workItems };
    } finally {
      clearTimeout(timeout);
    }
  }
}
