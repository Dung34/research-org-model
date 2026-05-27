import { z } from "zod";

function pick(obj: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) {
    if (Object.prototype.hasOwnProperty.call(obj, k) && obj[k] != null) return obj[k];
  }
  return undefined;
}

function str(v: unknown, fallback = ""): string {
  if (v == null) return fallback;
  return String(v).trim();
}

function strArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => str(x)).filter(Boolean);
}

export const ConfidenceSchema = z.enum(["high", "medium", "low"]);
export const InvolvementSchema = z.enum(["Leading", "Supporting", "Evaluation"]);
export const BudgetBandSchema = z.enum(["low", "medium", "high"]);

function normalizeConfidence(raw: unknown): z.infer<typeof ConfidenceSchema> {
  const s = str(raw).toLowerCase();
  if (s === "high" || s === "cao") return "high";
  if (s === "low" || s === "thấp") return "low";
  return "medium";
}

function normalizeInvolvement(raw: unknown): z.infer<typeof InvolvementSchema> {
  const s = str(raw).toLowerCase();
  if (s.startsWith("lead") || s.includes("chủ trì")) return "Leading";
  if (s.startsWith("support") || s.includes("hỗ trợ")) return "Supporting";
  return "Evaluation";
}

function normalizeBudgetBand(raw: unknown): z.infer<typeof BudgetBandSchema> {
  const s = str(raw).toLowerCase();
  if (s === "low" || s === "thấp") return "low";
  if (s === "high" || s === "cao" || s === "storm") return "high";
  return "medium";
}

const assumptionItemFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    return {
      text: str(pick(o, "text", "assumption", "note"), ""),
      confidence: normalizeConfidence(pick(o, "confidence", "level")),
    };
  },
  z.object({
    text: z.string().min(1),
    confidence: ConfidenceSchema,
  }),
);

const stakeholderFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    const roleRaw = pick(o, "role", "stakeholder", "title", "position");
    const roleStr = roleRaw != null ? str(roleRaw) : "";
    return {
      department: str(pick(o, "department", "dept", "team", "division"), ""),
      role: roleStr || null,
      involvement: normalizeInvolvement(
        pick(o, "involvement", "level", "involvement_level"),
      ),
    };
  },
  z.object({
    department: z.string().min(1),
    role: z.string().nullable(),
    involvement: InvolvementSchema,
  }),
);

const phaseFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    return {
      name: str(pick(o, "name", "phase", "stage"), "Phase"),
      timeline: str(pick(o, "timeline", "duration", "time"), ""),
    };
  },
  z.object({
    name: z.string().min(1),
    timeline: z.string(),
  }),
);

const personnelFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    const fn = str(pick(o, "function", "role", "team", "department"), "General");
    const hc = pick(o, "headcount", "count", "fte", "people");
    const n =
      typeof hc === "number"
        ? hc
        : parseInt(String(hc ?? "1").replace(/\D/g, ""), 10) || 1;
    return { function: fn, headcount: Math.min(Math.max(n, 1), 500) };
  },
  z.object({
    function: z.string().min(1),
    headcount: z.number().int().min(1).max(500),
  }),
);

const scopeEstimateFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    let phases = pick(o, "phases", "project_phases");
    if (!Array.isArray(phases)) phases = [];
    let personnel = pick(o, "personnel", "staffing", "team");
    if (!Array.isArray(personnel)) personnel = [];
    const note = pick(o, "budget_range_note", "budget_note", "budget_range");
    return {
      phases,
      personnel,
      duration: str(pick(o, "duration", "project_duration"), ""),
      budget_band: normalizeBudgetBand(
        pick(o, "budget_band", "budget", "budget_level"),
      ),
      budget_range_note: note != null && str(note) ? str(note) : null,
      assumptions: strArray(pick(o, "assumptions", "assumption")),
      confidence: normalizeConfidence(
        pick(o, "confidence", "estimate_confidence"),
      ),
    };
  },
  z.object({
    phases: z.array(phaseFromLlm).min(1).max(12),
    personnel: z.array(personnelFromLlm).min(1).max(20),
    duration: z.string(),
    budget_band: BudgetBandSchema,
    budget_range_note: z.string().nullable(),
    assumptions: z.array(z.string()).min(1).max(12),
    confidence: ConfidenceSchema,
  }),
);

const riskItemFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    return {
      risk: str(pick(o, "risk", "description", "text"), ""),
      mitigation: str(pick(o, "mitigation", "mitigation_measure", "action"), ""),
    };
  },
  z.object({
    risk: z.string().min(1),
    mitigation: z.string().min(1),
  }),
);

const kpiItemFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    return {
      name: str(pick(o, "name", "kpi", "metric"), ""),
      rationale: str(pick(o, "rationale", "reasoning", "description"), ""),
    };
  },
  z.object({
    name: z.string().min(1),
    rationale: z.string().min(1),
  }),
);

const opportunityFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    return {
      name: str(pick(o, "name", "title", "opportunity_name"), ""),
      description: str(pick(o, "description", "summary"), ""),
      value_for_both: str(pick(o, "value_for_both", "value", "business_impact"), ""),
      prerequisites: strArray(pick(o, "prerequisites", "prerequisite")),
      stakeholders: pick(o, "stakeholders", "departments", "stakeholder_map") ?? [],
      scope_estimate: pick(o, "scope_estimate", "scope", "project_scope") ?? {},
      risks: pick(o, "risks", "risk_items") ?? [],
      dependencies: strArray(pick(o, "dependencies", "dependency")),
      kpis: pick(o, "kpis", "kpi") ?? [],
      next_steps: strArray(pick(o, "next_steps", "actions")),
    };
  },
  z.object({
    name: z.string().min(1),
    description: z.string().min(1),
    value_for_both: z.string().min(1),
    prerequisites: z.array(z.string()).min(1).max(10),
    stakeholders: z.array(stakeholderFromLlm).min(1).max(24),
    scope_estimate: scopeEstimateFromLlm,
    risks: z.array(riskItemFromLlm).min(1).max(10),
    dependencies: z.array(z.string()).max(12),
    kpis: z.array(kpiItemFromLlm).min(3).max(8),
    next_steps: z.array(z.string()).min(1).max(12),
  }),
);

const strategicFitFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    return {
      capability_comparison: str(
        pick(o, "capability_comparison", "comparison", "fit_analysis"),
        "",
      ),
      target_pain_points: strArray(
        pick(o, "target_pain_points", "pain_points", "needs"),
      ),
      collaboration_models: strArray(
        pick(o, "collaboration_models", "models", "partnership_models"),
      ),
    };
  },
  z.object({
    capability_comparison: z.string().min(1),
    target_pain_points: z.array(z.string()).min(1).max(12),
    collaboration_models: z.array(z.string()).min(1).max(10),
  }),
);

const kickoffFromLlm = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    return {
      agenda: strArray(pick(o, "agenda", "meeting_agenda")),
      document_checklist: strArray(
        pick(o, "document_checklist", "documents", "checklist"),
      ),
    };
  },
  z.object({
    agenda: z.array(z.string()).min(1).max(20),
    document_checklist: z.array(z.string()).min(1).max(20),
  }),
);

export const PartnershipAnalysisSchema = z.preprocess(
  (raw) => {
    const o =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    const addAssumpRaw = pick(o, "additional_assumptions", "assumptions");
    return {
      executive_summary: pick(o, "executive_summary", "summary", "executiveSummary"),
      missing_field_questions: strArray(
        pick(o, "missing_field_questions", "missing_fields", "additional_questions"),
      ),
      additional_assumptions: Array.isArray(addAssumpRaw) ? addAssumpRaw : [],
      strategic_fit: pick(o, "strategic_fit", "strategic_fit_analysis") ?? {},
      opportunities: pick(o, "opportunities", "collaboration_opportunities") ?? [],
      priority_next_steps: pick(
        o,
        "priority_next_steps",
        "short_term_actions",
        "next_steps",
      ),
      kickoff_meeting: pick(o, "kickoff_meeting", "kickoff") ?? {},
      key_assumptions: pick(o, "key_assumptions", "assumptions_list"),
      questions_to_answer: strArray(
        pick(o, "questions_to_answer", "open_questions"),
      ),
    };
  },
  z.object({
    executive_summary: z.string().min(1),
    missing_field_questions: z.array(z.string()).max(20),
    additional_assumptions: z.array(assumptionItemFromLlm).max(15),
    strategic_fit: strategicFitFromLlm,
    opportunities: z.array(opportunityFromLlm).min(3).max(8),
    priority_next_steps: z.array(z.string()).min(1).max(15),
    kickoff_meeting: kickoffFromLlm,
    key_assumptions: z.array(z.string()).min(1).max(20),
    questions_to_answer: z.array(z.string()).max(20),
  }),
);

export type PartnershipAnalysis = z.infer<typeof PartnershipAnalysisSchema>;
