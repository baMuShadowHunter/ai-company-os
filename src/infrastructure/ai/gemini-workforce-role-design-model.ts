import type { WorkforceHiringModelPort } from "../../application/workforce/workforce-hiring-service.ts";
import { workforceCharterComplete, type WorkforceProfileRoleLevel, type WorkforceRoleCharter } from "../../domain/workforce-profile.ts";

export interface GeminiRoleDesignConfig {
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

const ROLE_LEVELS: readonly WorkforceProfileRoleLevel[] = ["executive", "manager", "specialist"];
const MAX_TIMEOUT_MS = 60_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * Gemini-backed role designer. This proposes a draft only; it never creates,
 * approves, provisions or activates an employee. The caller must persist the
 * proposal and obtain the required human approval separately.
 */
export class GeminiWorkforceRoleDesignModel implements WorkforceHiringModelPort {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly request: typeof fetch;

  constructor(config: GeminiRoleDesignConfig) {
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

  async proposeRole(input: Parameters<WorkforceHiringModelPort["proposeRole"]>[0]): Promise<unknown> {
    const prompt = [
      "You are designing a proposed AI employee role for a private company operating system.",
      "Return one JSON object only with keys: title, roleLevel, charter.",
      "roleLevel must be executive, manager, or specialist.",
      "charter must contain non-empty strings: mission, expertise, competencyLimits, deliverables, qualityStandards, decisionRights, successMeasures, and a capabilities array.",
      "The capabilities array must include every required capability exactly as written. Do not add permissions or imply authority not stated in the task.",
      "Design the narrowest role that can reliably deliver the requested work. Do not invent company facts, tools, credentials, reporting lines, or prior experience.",
      "The role is only a proposal. Important actions require explicit human authorization.",
      JSON.stringify(input),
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
            generationConfig: { responseMimeType: "application/json", maxOutputTokens: 4096, temperature: 0.2 },
          }),
          signal: controller.signal,
        },
      );
      if (!response.ok) {
        // Never include provider response bodies: they can contain request or account details.
        throw new Error(`Gemini role design request failed with HTTP ${response.status}.`);
      }
      const payload = await response.json() as GeminiGenerateResponse;
      const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
      if (!text) throw new Error(payload.promptFeedback?.blockReason
        ? "Gemini blocked the role design request."
        : "Gemini returned no role design content.");
      let proposed: unknown;
      try { proposed = JSON.parse(text); } catch { throw new Error("Gemini returned invalid JSON for the role design."); }
      if (!isRecord(proposed) || typeof proposed.title !== "string" ||
          !ROLE_LEVELS.includes(proposed.roleLevel as WorkforceProfileRoleLevel) ||
          !isRecord(proposed.charter)) {
        throw new Error("Gemini returned an incomplete role design.");
      }
      const charter = proposed.charter as unknown as WorkforceRoleCharter;
      if (!workforceCharterComplete(charter) ||
          !input.requiredCapabilities.every((capability) => charter.capabilities.includes(capability))) {
        throw new Error("Gemini role charter is incomplete or omits required capabilities.");
      }
      return { title: proposed.title, roleLevel: proposed.roleLevel, charter };
    } finally {
      clearTimeout(timeout);
    }
  }
}
