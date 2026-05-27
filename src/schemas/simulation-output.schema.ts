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

/** Chủ đề điểm chạm — key tiếng Anh cho JSON; UI map sang tiếng Việt. */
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

/** Ưu tiên xử lý của sale cho play này (JSON key vẫn là \`impact\`). */
export const PlayPrioritySchema = z.enum(["low", "medium", "high"]);

export const OrgEngagementPlaySchema = z.object({
  /** Cách sale xử lý vai trò này trong deal — hành động cụ thể, gắn bằng chứng đầu vào. */
  text: z.string().min(1),
  category: PlayCategorySchema,
  impact: PlayPrioritySchema,
});

export type OrgEngagementPlay = z.infer<typeof OrgEngagementPlaySchema>;
export type PlayCategory = z.infer<typeof PlayCategorySchema>;
export type PlayPriority = z.infer<typeof PlayPrioritySchema>;

/** @deprecated Use PlayCategorySchema */
export const ConcernCategorySchema = PlayCategorySchema;
/** @deprecated Use PlayPrioritySchema */
export const ConcernImpactSchema = PlayPrioritySchema;
/** @deprecated Use OrgEngagementPlaySchema */
export const OrgConcernItemSchema = OrgEngagementPlaySchema;
export type OrgConcernItem = OrgEngagementPlay;
export type ConcernCategory = PlayCategory;
export type ConcernImpact = PlayPriority;

function normalizePlayCategory(raw: unknown): PlayCategory {
  const s = String(raw ?? "")
    .toLowerCase()
    .trim()
    .replace(/-/g, "_");
  const parsed = PlayCategorySchema.safeParse(s);
  if (parsed.success) return parsed.data;
  const t = s.replace(/_/g, " ");
  if (/\b(budget|roi|capex|opex|payback|tc|fp&a|cfo|giá)\b/.test(t))
    return "budget_roi";
  if (
    /\b(security|compliance|soc2|iso|gdpr|dpa|pentest|audit|ciso|legal)\b/.test(
      t,
    )
  )
    return "security_compliance";
  if (
    /\b(api|integrat|latency|sla|architect|legacy|stack|deploy|k8s|cloud)\b/.test(
      t,
    )
  )
    return "technical_integration";
  if (/\b(timeline|deadline|milestone|rollout|go-?live|quý|tháng)\b/.test(t))
    return "timeline_delivery";
  if (
    /\b(vendor|lock-?in|concentration|substitute|contract|sla vendor)\b/.test(t)
  )
    return "vendor_risk";
  if (/\b(stakeholder|alignment|politic|sponsor|bu\s|p&l|matrix)\b/.test(t))
    return "org_politics";
  if (
    /\b(otif|kpi|warehouse|ops|inventory|shrink|uptime|sla vận hành)\b/.test(t)
  )
    return "operations_kpi";
  return "other";
}

function normalizePlayPriority(raw: unknown): PlayPriority {
  const s = String(raw ?? "")
    .toLowerCase()
    .trim();
  const parsed = PlayPrioritySchema.safeParse(s);
  if (parsed.success) return parsed.data;
  if (/\b(high|critical|blocker|must|urgent|severe|ưu tiên cao|làm trước)\b/.test(s))
    return "high";
  if (/\b(low|minor|nice|optional|later|sau|thấp)\b/.test(s)) return "low";
  return "medium";
}

function guessCategoryFromText(text: string): PlayCategory {
  return normalizePlayCategory(guessCategoryFromTextHint(text));
}

function guessCategoryFromTextHint(text: string): string {
  const t = text.toLowerCase();
  if (/\b(ngân sách|roi|payback|capex|opex|tc|chi phí|đầu tư)\b/.test(t))
    return "budget_roi";
  if (/\b(bảo mật|tuân thủ|soc2|iso|gdpr|dpa|pentest|audit|ciso)\b/.test(t))
    return "security_compliance";
  if (
    /\b(tích hợp|api|latency|kiến trúc|legacy|triển khai kỹ thuật|k8s|workshop|checklist)\b/.test(
      t,
    )
  )
    return "technical_integration";
  if (/\b(tiến độ|deadline|milestone|go-live|lộ trình|thời gian)\b/.test(t))
    return "timeline_delivery";
  if (/\b(vendor|lock-in|hợp đồng|nhà cung cấp)\b/.test(t))
    return "vendor_risk";
  if (/\b(alignment|stakeholder|sponsor|bu |p&l|chính trị|exec brief)\b/.test(t))
    return "org_politics";
  if (/\b(kpi|vận hành|kho|otif|inventory|uptime)\b/.test(t))
    return "operations_kpi";
  return "other";
}

function guessPriorityFromText(text: string): PlayPriority {
  const t = text.toLowerCase();
  if (
    /\b(blocker|phải có|ưu tiên cao|critical|gấp|bắt buộc|làm trước|do first)\b/.test(
      t,
    )
  )
    return "high";
  if (/\b(nhẹ|sau|nice|tuỳ chọn|low priority|optional)\b/.test(t)) return "low";
  return "medium";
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

function normalizeOneEngagementPlay(raw: unknown): OrgEngagementPlay | null {
  if (typeof raw === "string") {
    const text = raw.trim();
    if (!text) return null;
    return {
      text,
      category: guessCategoryFromText(text),
      impact: guessPriorityFromText(text),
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
    return {
      text,
      category: normalizePlayCategory(
        pick(o, "category", "type", "bucket", "theme"),
      ),
      impact: normalizePlayPriority(
        pick(o, "impact", "priority", "severity", "level", "weight"),
      ),
    };
  }
  return null;
}

/** Chuẩn hoá engagement_plays: string[] legacy, concerns alias, object { text, category?, impact? }. */
const engagementPlaysFromLlm = z.preprocess((v) => {
  const flat = flattenPlayInput(v);
  const out: OrgEngagementPlay[] = [];
  for (const item of flat) {
    const n = normalizeOneEngagementPlay(item);
    if (n) out.push(n);
  }
  return out;
}, z.array(OrgEngagementPlaySchema).max(8));

/** Cấp 3: chức danh — LLM hay dùng title/position thay vì role. */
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
    return {
      role:
        role != null && String(role).trim()
          ? String(role).trim()
          : "(chưa có chức danh — kiểm tra JSON: cần key `role` hoặc `title`)",
      power_level:
        power != null && String(power).trim() ? String(power).trim() : "",
      engagement_plays: plays ?? [],
    };
  },
  z.object({
    role: z.string(),
    power_level: z.string(),
    engagement_plays: engagementPlaysFromLlm,
  }),
);

export const OrgRoleSchema = orgRoleFromLlm;

/** Cấp 2: mảng — roles đôi khi nằm ở positions/people. */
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

/** Cấp 1: phòng ban — segments đôi khi là units/children. */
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

/** Một lần LLM: company_overview + cây org 3 cấp. */
export const SimulationOutputSchema = z.object({
  company_overview: companyOverviewInner,
  business_org_model: businessOrgModelFromLlm,
});

export type SimulationOutput = z.infer<typeof SimulationOutputSchema>;
export type CompanyOverviewInner = z.infer<typeof companyOverviewInner>;
