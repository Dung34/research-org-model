import { z } from "zod";
import {
  BusinessModelSchema,
  EstimatedSizeSchema,
} from "./analyze-company.schema.js";

const companyOverviewInner = z.object({
  name: z.string(),
  domain: z.string(),
  analyzed_model: BusinessModelSchema,
  stage: EstimatedSizeSchema,
});

function pick(obj: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) {
    if (Object.prototype.hasOwnProperty.call(obj, k) && obj[k] != null)
      return obj[k];
  }
  return undefined;
}

export const POWER_LEVEL_LABELS = [
  "Entry Point / Champion",
  "Gatekeeper",
  "Decision Maker",
  "Economic Buyer",
] as const;

export const PowerLevelSchema = z.enum(POWER_LEVEL_LABELS);

export type PowerLevel = z.infer<typeof PowerLevelSchema>;

export const EngagementPlayTypeSchema = z.enum([
  "opening_message",
  "proof_collateral",
]);

export type EngagementPlayType = z.infer<typeof EngagementPlayTypeSchema>;

export const OrgEngagementPlaySchema = z.object({
  type: EngagementPlayTypeSchema,
  text: z.string().min(1),
});

export type OrgEngagementPlay = z.infer<typeof OrgEngagementPlaySchema>;

export const RiskSeveritySchema = z.enum(["low", "medium", "high"]);

export const OrgUsageRiskSchema = z.object({
  risk: z.string().min(1),
  mitigation: z.string().min(1),
  severity: RiskSeveritySchema,
});

export type OrgUsageRisk = z.infer<typeof OrgUsageRiskSchema>;

/** @deprecated Legacy category — UI may still receive from old cached responses. */
export const PlayCategorySchema = z.enum([
  "budget_roi",
  "security_compliance",
  "technical_integration",
  "timeline_delivery",
  "vendor_risk",
  "org_politics",
  "operations_kpi",
  "other",
]);

export const PlayPrioritySchema = z.enum(["low", "medium", "high"]);

export function normalizePowerLevel(raw: unknown): PowerLevel {
  const s = String(raw ?? "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
  if (/economic|budget owner|cfo|procurement sign|ngân sách|chốt tiền/.test(s))
    return "Economic Buyer";
  if (/gatekeeper|gate keep|gate-keep|ciso|security review|compliance gate|kiểm duyệt/.test(s))
    return "Gatekeeper";
  if (/decision maker|decider|decision-maker|trưởng bộ phận|department head/.test(s))
    return "Decision Maker";
  if (
    /entry point|champion|influencer|operator|end user|practitioner|người dùng|tiếp cận đầu/.test(
      s,
    )
  )
    return "Entry Point / Champion";
  for (const label of POWER_LEVEL_LABELS) {
    if (s === label.toLowerCase()) return label;
  }
  if (s === "champion" || s.includes("champion")) return "Entry Point / Champion";
  if (s.includes("influencer")) return "Gatekeeper";
  return "Entry Point / Champion";
}

function flattenPlayInput(v: unknown): unknown[] {
  if (v == null) return [];
  if (Array.isArray(v)) return v;
  if (typeof v === "string") {
    return v
      .split(/\s*[,;|]\s*|\n+|•|–|-\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [v];
}

function normalizeRiskSeverity(raw: unknown): z.infer<typeof RiskSeveritySchema> {
  const s = String(raw ?? "")
    .toLowerCase()
    .trim();
  const parsed = RiskSeveritySchema.safeParse(s);
  if (parsed.success) return parsed.data;
  if (/\b(high|critical|blocker|severe|nghiêm trọng|cao)\b/.test(s))
    return "high";
  if (/\b(low|minor|nhẹ|thấp)\b/.test(s)) return "low";
  return "medium";
}

function normalizeOneUsageRisk(raw: unknown): OrgUsageRisk | null {
  if (typeof raw === "string") {
    const risk = raw.trim();
    if (!risk) return null;
    return {
      risk,
      mitigation: "Prepare a fallback plan and align responsibilities before rollout.",
      severity: "medium",
    };
  }
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>;
    const riskRaw = pick(
      o,
      "risk",
      "issue",
      "risk_text",
      "description",
      "problem",
      "name",
    );
    const mitigationRaw = pick(
      o,
      "mitigation",
      "response",
      "action",
      "handling",
      "countermeasure",
      "playbook",
    );
    const risk = riskRaw != null ? String(riskRaw).trim() : "";
    if (!risk) return null;
    const mitigation =
      mitigationRaw != null && String(mitigationRaw).trim()
        ? String(mitigationRaw).trim()
        : "Prepare a fallback plan and align responsibilities before rollout.";
    return {
      risk,
      mitigation,
      severity: normalizeRiskSeverity(pick(o, "severity", "impact", "priority")),
    };
  }
  return null;
}

const FALLBACK_RISKS: OrgUsageRisk[] = [
  {
    risk: "Timeline slippage during onboarding due to unclear ownership.",
    mitigation:
      "Define a RACI matrix and weekly checkpoint cadence before kickoff.",
    severity: "medium",
  },
  {
    risk: "Integration scope creep with legacy systems.",
    mitigation:
      "Lock PoC scope and acceptance criteria in a signed technical checklist.",
    severity: "medium",
  },
];

function normalizeUsageRisks(raw: unknown): OrgUsageRisk[] {
  const flat = flattenPlayInput(raw);
  const out: OrgUsageRisk[] = [];
  for (const item of flat) {
    const n = normalizeOneUsageRisk(item);
    if (n) out.push(n);
    if (out.length >= 3) break;
  }
  if (out.length === 0) return FALLBACK_RISKS;
  return out.slice(0, 3);
}

function inferPlayType(
  rawType: unknown,
  index: number,
  text: string,
): EngagementPlayType {
  const t = String(rawType ?? "")
    .toLowerCase()
    .trim();
  if (t === "opening_message" || t === "proof_collateral") return t;
  if (/opening|message|thông điệp|gõ cửa|hook|knock/.test(t))
    return "opening_message";
  if (/proof|collateral|tài liệu|dữ liệu|artifact|evidence|pack/.test(t))
    return "proof_collateral";
  if (index === 0) return "opening_message";
  if (/roi|one-?pager|brief|deck|checklist|pack|worksheet|poc|scope/.test(text.toLowerCase()))
    return "proof_collateral";
  return index === 0 ? "opening_message" : "proof_collateral";
}

function normalizeOneEngagementPlay(
  raw: unknown,
  index: number,
): OrgEngagementPlay | null {
  if (typeof raw === "string") {
    const text = raw.trim();
    if (!text) return null;
    return {
      type: inferPlayType(undefined, index, text),
      text,
    };
  }
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>;
    const textRaw = pick(
      o,
      "text",
      "play",
      "approach",
      "sales_move",
      "action",
      "concern",
      "pain",
      "description",
      "message",
      "body",
      "label",
    );
    const text = textRaw != null ? String(textRaw).trim() : "";
    if (!text) return null;
    const typeRaw = pick(o, "type", "play_type", "playType");
    return {
      type: inferPlayType(typeRaw, index, text),
      text,
    };
  }
  return null;
}

const DISCOVERY_OPENING =
  "Assumption: lead with a 20-minute discovery on current workflow pain tied to the offering scope.";
const DISCOVERY_PROOF =
  "Assumption: share a one-page capability overview and 2 relevant customer references after discovery.";

export function normalizeEngagementPlaysPair(raw: unknown): OrgEngagementPlay[] {
  const flat = flattenPlayInput(raw);
  const plays: OrgEngagementPlay[] = [];
  for (let i = 0; i < flat.length && plays.length < 2; i++) {
    const n = normalizeOneEngagementPlay(flat[i], plays.length);
    if (n) plays.push(n);
  }
  while (plays.length < 2) {
    plays.push({
      type: plays.length === 0 ? "opening_message" : "proof_collateral",
      text: plays.length === 0 ? DISCOVERY_OPENING : DISCOVERY_PROOF,
    });
  }
  return [
    {
      type: "opening_message",
      text: plays[0]!.text,
    },
    {
      type: "proof_collateral",
      text: plays[1]!.text,
    },
  ];
}

/** OpenAI json_schema requires `items` as one object schema — not z.tuple (array of item schemas). */
const engagementPlaysFromLlm = z.preprocess(
  (v) => normalizeEngagementPlaysPair(v),
  z.array(OrgEngagementPlaySchema).length(2),
);

const usageRisksFromLlm = z.preprocess(
  (v) => normalizeUsageRisks(v),
  z.array(OrgUsageRiskSchema).min(1).max(3),
);

const orgRoleFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    const role = pick(
      o,
      "role",
      "title",
      "job_title",
      "jobTitle",
      "position",
      "chuc_danh",
    );
    const power = pick(
      o,
      "power_level",
      "powerLevel",
      "power",
      "buying_role",
      "influence",
    );
    const plays = pick(
      o,
      "engagement_plays",
      "engagementPlays",
      "sales_plays",
      "salesPlays",
      "plays",
      "concerns",
      "pain_points",
      "pains",
      "worries",
    );
    const usageRisks = pick(
      o,
      "usage_risks",
      "usageRisks",
      "risks",
      "risk_items",
      "adoption_risks",
      "deployment_risks",
    );
    return {
      role:
        role != null && String(role).trim()
          ? String(role).trim()
          : "(missing role — use key `role` or `title`)",
      power_level: normalizePowerLevel(power),
      engagement_plays: plays ?? [],
      usage_risks: usageRisks ?? [],
    };
  },
  z.object({
    role: z.string(),
    power_level: PowerLevelSchema,
    engagement_plays: engagementPlaysFromLlm,
    usage_risks: usageRisksFromLlm,
  }),
);

export const OrgRoleSchema = orgRoleFromLlm;

const orgSegmentFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    const name = pick(
      o,
      "name",
      "segment_name",
      "segment",
      "business_line",
      "line",
    );
    const summary = pick(o, "summary", "description", "overview");
    let roles = pick(
      o,
      "roles",
      "positions",
      "people",
      "job_roles",
      "stakes",
      "titles",
    );
    if (!Array.isArray(roles)) roles = [];
    return {
      name: name != null ? String(name) : "",
      summary: summary != null ? String(summary) : "",
      roles,
    };
  },
  z.object({
    name: z.string().min(1),
    summary: z.preprocess(
      (v) => (v == null || v === "" ? "" : String(v)),
      z.string(),
    ),
    roles: z.array(orgRoleFromLlm).min(1).max(24),
  }),
);

export const OrgSegmentSchema = orgSegmentFromLlm;

const orgDivisionFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    const name = pick(
      o,
      "name",
      "division",
      "department",
      "department_name",
      "unit",
    );
    const summary = pick(o, "summary", "description", "mission");
    let segments = pick(
      o,
      "segments",
      "business_lines",
      "units",
      "children",
      "subdivisions",
    );
    if (!Array.isArray(segments)) segments = [];
    return {
      name: name != null ? String(name) : "",
      summary: summary != null ? String(summary) : "",
      segments,
    };
  },
  z.object({
    name: z.string().min(1),
    summary: z.preprocess(
      (v) => (v == null || v === "" ? "" : String(v)),
      z.string(),
    ),
    segments: z.array(orgSegmentFromLlm).min(1).max(12),
  }),
);

export const OrgDivisionSchema = orgDivisionFromLlm;

const businessOrgModelFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    let divisions = pick(o, "divisions", "Divisions");
    if (!Array.isArray(divisions)) divisions = [];
    return { divisions };
  },
  z.object({
    divisions: z.array(OrgDivisionSchema).min(1).max(10),
  }),
);

export type OrgRole = z.infer<typeof OrgRoleSchema>;
export type OrgSegment = z.infer<typeof OrgSegmentSchema>;
export type OrgDivision = z.infer<typeof OrgDivisionSchema>;
export type BusinessOrgModel = z.infer<typeof businessOrgModelFromLlm>;

export const SalesMapMetaSchema = z.object({
  offering_scope: z.string().optional(),
  industry_archetype: z.string().optional(),
  excluded_rationale: z.string().optional(),
});

export const SimulationOutputSchema = z.object({
  company_overview: companyOverviewInner,
  business_org_model: businessOrgModelFromLlm,
  sales_map_meta: SalesMapMetaSchema.optional(),
});

export type SimulationOutput = z.infer<typeof SimulationOutputSchema>;
export type CompanyOverviewInner = z.infer<typeof companyOverviewInner>;
