import type { z } from "zod";
import type { EnrichedCompanyInput } from "../schemas/analyze-company.schema.js";
import {
  BusinessModelSchema,
  EstimatedSizeSchema,
} from "../schemas/analyze-company.schema.js";
import { vendorOfferingBlob } from "./vendor-context.js";

type EstimatedSize = z.infer<typeof EstimatedSizeSchema>;
type BusinessModel = z.infer<typeof BusinessModelSchema>;

/** 10 continuous axes (0–1) replacing discrete base templates + domain modules. */
export type OrgProfile = {
  centralization: number;
  functional_vs_divisional: number;
  decision_speed: number;
  commercial_motion: number;
  budget_horizon: number;
  change_appetite: number;
  tech_intensity: number;
  ops_intensity: number;
  data_sensitivity: number;
  regulatory_pressure: number;
};

export type OverviewBase = {
  domain: string;
  stage: EstimatedSize;
  analyzed_model: BusinessModel;
};

export const DIMENSION_DESCRIPTIONS: Record<keyof OrgProfile, string> = {
  centralization:
    "Mức tập trung quyền lực và số tầng gate (0=founder ký hết, 1=HQ matrix nhiều gate EA/Legal/Procurement).",
  functional_vs_divisional:
    "Trục tổ chức (0=functional thuần, 1=divisional/matrix theo BU/product/geo).",
  decision_speed:
    "Tốc độ mua (0=RFP/security dài, 1=trial/thẻ công ty quyết nhanh).",
  commercial_motion:
    "Motion thương mại (0=top-down mandate, 1=bottom-up eng/end-user lan ngang).",
  budget_horizon:
    "Chu kỳ chi (0=OPEX ngắn, 1=CAPEX/transformation dài hạn).",
  change_appetite:
    "Khát đổi mới (0=bảo thủ/legacy, 1=early adopter/innovation).",
  tech_intensity:
    "Độ nặng product/engineering (0=dịch vụ thuần, 1=SaaS/platform/AI là core).",
  ops_intensity:
    "Vận hành vật lý (0=digital-pure, 1=kho/store/fleet/manufacturing dày).",
  data_sensitivity:
    "Nhạy cảm dữ liệu (0=ít PII, 1=PII/PHI/thanh toán quy mô lớn).",
  regulatory_pressure:
    "Áp lực tuân thủ (0=thấp, 1=HIPAA/SOC2/PCI/GDPR/audit nặng).",
};

function clamp01(x: number): number {
  if (Number.isNaN(x)) return 0;
  return Math.min(1, Math.max(0, x));
}

function blob(input: EnrichedCompanyInput): string {
  return `${input.corporate_initiatives} ${input.trigger_events} ${input.financial_capacity} ${input.tech_stack} ${input.industry} ${vendorOfferingBlob(input)} ${input.relationship_to_target ?? ""}`.toLowerCase();
}

/** Strip protocol/path; lowercase hostname; drop leading www. */
export function parseCleanHostname(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  try {
    if (/^https?:\/\//i.test(s)) {
      const u = new URL(s);
      return u.hostname.toLowerCase().replace(/^www\./, "");
    }
    const host = s.split("/")[0]?.split("?")[0]?.split(":")[0] ?? "";
    return host.toLowerCase().replace(/^www\./, "");
  } catch {
    const host = s.split("/")[0]?.split("?")[0] ?? "";
    return host.toLowerCase().replace(/^www\./, "");
  }
}

export function deriveOverviewBase(input: EnrichedCompanyInput): OverviewBase {
  return {
    domain: parseCleanHostname(input.domain) || input.domain.trim(),
    stage: input.estimated_size,
    analyzed_model: input.business_model,
  };
}

export function scoreCentralization(input: EnrichedCompanyInput): number {
  const text = blob(input);
  let s =
    input.estimated_size === "Enterprise"
      ? 0.85
      : input.estimated_size === "Scale-up"
        ? 0.45
        : 0.1;
  if (/\b(tập đoàn|holding|multi-?bu|global|mnc|đa bu)\b/i.test(text)) s += 0.1;
  if (/\b(m&a|merger|ipo|governance)\b/i.test(text)) s += 0.1;
  return clamp01(s);
}

export function scoreFunctionalVsDivisional(input: EnrichedCompanyInput): number {
  const text = blob(input);
  let d =
    input.estimated_size === "SME" ? 0.2 : input.estimated_size === "Scale-up" ? 0.5 : 0.7;
  if (/\b(holding|đa ngành|multi-?product|multi-?region|nhiều bu|several business)\b/i.test(text))
    d += 0.15;
  if (/\b(b2b2c|marketplace|platform)\b/i.test(text)) d += 0.1;
  return clamp01(d);
}

export function scoreTechIntensity(input: EnrichedCompanyInput): number {
  const text = blob(input);
  let s = 0.25;
  if (/\b(saas|api|sdk|cloud|ml|ai|iot|edge|platform|software|engineering|devops)\b/.test(text))
    s += 0.35;
  if (/\b(tech|saas|fintech|deep tech)\b/.test(input.industry.toLowerCase())) s += 0.2;
  if (input.business_model === "B2B" && /\b(api|cloud|saas)\b/.test(text)) s += 0.1;
  return clamp01(s);
}

export function scoreOpsIntensity(input: EnrichedCompanyInput): number {
  const text = blob(input);
  let s = 0.15;
  if (
    /\b(retail|warehouse|logistics|supply|inventory|3pl|manufacturing|f&b|fleet|\bdc\b|picking|sku|kho|bán lẻ)\b/.test(
      text,
    )
  )
    s += 0.55;
  return clamp01(s);
}

export function scoreDataSensitivity(input: EnrichedCompanyInput): number {
  const text = blob(input);
  let s = 0.2;
  if (/\b(health|phi|pii|patient|medical|nhạy cảm dữ liệu)\b/.test(text)) s += 0.45;
  if (/\b(finance|bank|payment|credit|thanh toán)\b/.test(text)) s += 0.35;
  if (/\b(pii|encryption|data residency|customer data|gdpr)\b/.test(text)) s += 0.25;
  return clamp01(s);
}

export function scoreRegulatoryPressure(input: EnrichedCompanyInput): number {
  const text = blob(input);
  let s = 0.15;
  if (/\b(hipaa|soc2|pci|gdpr|iso\s*27001|ndpr|compliance|audit|regulated|tuân thủ)\b/i.test(text))
    s += 0.45;
  if (/\b(health|bank|insurance|gov|government)\b/.test(input.industry.toLowerCase())) s += 0.35;
  return clamp01(s);
}

export function scoreBudgetHorizon(input: EnrichedCompanyInput): number {
  const text = `${input.financial_capacity} ${input.trigger_events} ${input.corporate_initiatives}`.toLowerCase();
  let s =
    input.estimated_size === "SME" ? 0.2 : input.estimated_size === "Scale-up" ? 0.45 : 0.65;
  if (/\b(capex|đầu tư dài|transformation|3\s*-\s*5 năm|depreciation|khấu hao)\b/i.test(text))
    s += 0.2;
  if (input.estimated_size === "Enterprise" && /\btransformation\b/i.test(text)) s += 0.15;
  return clamp01(s);
}

export function scoreChangeAppetite(input: EnrichedCompanyInput): number {
  const text = blob(input);
  let s = 0.45;
  if (/\b(ai|innovation|đổi mới|transformation|lab|experiment|pilot nhanh)\b/i.test(text))
    s += 0.25;
  if (/\b(k8s|kubernetes|serverless|microservices|cloud\s*native)\b/i.test(text)) s += 0.15;
  if (/\b(banking legacy|government|công chức|mainframe|legacy)\b/i.test(text)) s -= 0.2;
  return clamp01(s);
}

export function scoreDecisionSpeed(
  input: EnrichedCompanyInput,
  centralization: number,
  regulatoryPressure: number,
): number {
  let s = 0.55 - 0.45 * centralization;
  if (regulatoryPressure > 0.5) s -= 0.2;
  if (
    input.estimated_size === "SME" &&
    /\b(opex|thẻ|trial|pilot nhanh|thanh toán nhanh)\b/i.test(
      `${input.financial_capacity} ${input.trigger_events}`,
    )
  )
    s += 0.2;
  if (/\b(bank|insurance|health|regulated)\b/i.test(input.industry.toLowerCase())) s -= 0.15;
  return clamp01(s);
}

export function scoreCommercialMotion(
  input: EnrichedCompanyInput,
  techIntensity: number,
  regulatoryPressure: number,
): number {
  let s = 0.35 + 0.35 * techIntensity - 0.25 * regulatoryPressure;
  const vo = vendorOfferingBlob(input);
  if (/\b(developer|plg|freemium|self-?serve|api first)\b/.test(vo)) s += 0.3;
  if (/\b(top-?down|mandate|c-level|ban lãnh đạo)\b/i.test(input.corporate_initiatives)) s -= 0.15;
  return clamp01(s);
}

export function scoreOrgProfile(input: EnrichedCompanyInput): OrgProfile {
  const tech_intensity = scoreTechIntensity(input);
  const regulatory_pressure = scoreRegulatoryPressure(input);
  const centralization = scoreCentralization(input);

  return {
    centralization,
    functional_vs_divisional: scoreFunctionalVsDivisional(input),
    decision_speed: scoreDecisionSpeed(input, centralization, regulatory_pressure),
    commercial_motion: scoreCommercialMotion(input, tech_intensity, regulatory_pressure),
    budget_horizon: scoreBudgetHorizon(input),
    change_appetite: scoreChangeAppetite(input),
    tech_intensity,
    ops_intensity: scoreOpsIntensity(input),
    data_sensitivity: scoreDataSensitivity(input),
    regulatory_pressure,
  };
}

export function formatProfileVectorBlock(profile: OrgProfile): string {
  const keys = Object.keys(DIMENSION_DESCRIPTIONS) as (keyof OrgProfile)[];
  const lines = keys.map((k) => {
    const v = profile[k].toFixed(2);
    const desc = DIMENSION_DESCRIPTIONS[k];
    return `- **${k}**: ${v} — ${desc}`;
  });
  return `## Profile vector (prior weights for org/GTM; may diverge if evidence conflicts — note in buyer_inference_note)\n${lines.join("\n")}`;
}

export function formatOverviewBaseBlock(base: OverviewBase): string {
  return `## Overview base (code-derived — MUST copy \`domain\`, \`stage\`, \`analyzed_model\` into JSON unchanged; only generate short \`name\`)
- **domain**: ${base.domain}
- **stage**: ${base.stage}
- **analyzed_model**: ${base.analyzed_model}`;
}
