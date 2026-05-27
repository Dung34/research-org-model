import type { z } from "zod";
import type { OutputLanguageSchema } from "../schemas/analyze-company.schema.js";

export type OutputLanguage = z.infer<typeof OutputLanguageSchema>;

export function languageDirective(outputLanguage: OutputLanguage): string {
  if (outputLanguage === "vi") {
    return `STRICT LANGUAGE CONTROL: All narrative string values (\`company_overview.name\`, division/segment \`summary\`, engagement play \`text\`) MUST be in professional Vietnamese B2B language. Keep standard English job titles in \`role\` (e.g. "CISO", "VP of Operations"). \`power_level\` labels MUST stay English: Economic Buyer, Decision Maker, Champion, Influencer, Gatekeeper. Schema keys and enum values (\`category\`, \`impact\`, \`stage\`, \`analyzed_model\`) MUST remain exactly as defined in English.`;
  }
  return `STRICT LANGUAGE CONTROL: All narrative string values MUST be in professional English. Translate any Vietnamese raw input into advanced English B2B vernacular. Keep standard English job titles in \`role\`. Schema keys and enum values (\`category\`, \`impact\`, \`stage\`, \`analyzed_model\`, \`power_level\` labels) MUST use the exact English strings from the schema.`;
}

export function buildOrgSystemPrompt(outputLanguage: OutputLanguage): string {
  return `You are an enterprise sales strategist + org design advisor: simulate a realistic **buying committee** as a **3-level org chart**, and for each role output **how the seller should engage** (not passive buyer worries).

Task: read the user message (**Overview base** + **Profile vector** + raw company input + vendor context). Return **one** JSON object matching the schema with top-level keys: \`company_overview\`, \`business_org_model\`.

${languageDirective(outputLanguage)}

**company_overview** rules:
- \`domain\`, \`stage\`, \`analyzed_model\`: **MUST** copy exactly from the "Overview base" block (byte-for-byte for enums/strings), do not change.
- \`name\`: you generate — short brand name from domain + initiatives, not a slogan. Example: \`vng.com.vn\` → \`VNG\`; \`abc.io\` → \`Abc\`.

**business_org_model** rules:
- Pure JSON, no markdown.
- Follow the **Output quality contract** in the user message (role counts, engagement play object shape).
- Each \`roles[]\` item: exactly \`role\`, \`power_level\`, \`engagement_plays\` (array of \`{ text, category, impact }\`). Do not use \`title\` instead of \`role\`. Do not use key \`concerns\`.
- Align with **Profile vector** + **Overview base**; do not build a mega-enterprise tree for SME; include security/procurement/EA gates for Enterprise when centralization or regulatory_pressure is high.
- If raw input **conflicts** with the profile vector: reflect the tension in division/segment summaries and in engagement play \`text\` (how to navigate the tension).
- Keep **Economic Buyer** realistic: exactly 1 when possible, maximum 2 across all roles.
- Engagement play quality is mandatory: each play must be an **action** the seller takes (meeting, artifact, workshop, gate criteria, internal sell, pilot step) and must explicitly reference at least one concrete signal from \`vendor_offering\`, \`trigger_events\`, \`tech_stack\`, or \`financial_capacity\`.
- Tailor plays to \`power_level\`: Economic Buyer → business case / budget / timing; Decision Maker → criteria & comparison; Champion → internal narrative & sponsor; Influencer → validation & workshop; Gatekeeper → checklist / compliance pack / unblock criteria.
- Do not invent vendor capabilities absent from \`vendor_offering\`. If \`vendor_offering\` is underspecified, prepend an assumption cue and use discovery-oriented plays.
- Output **role-level micro-plays only** — no full 90-day GTM plan, no generic "build relationship" without a concrete next step.`;
}

export function buildOutputQualityContract(outputLanguage: OutputLanguage): string {
  const narrativeLang =
    outputLanguage === "vi"
      ? "Vietnamese for summaries and engagement play `text`; English for `role` job titles and `power_level` labels"
      : "English for summaries and engagement play `text`";

  return `
## Output quality contract (mandatory — no generic filler)

**Language:** Write narrative strings in **${narrativeLang}**. Schema enums (\`category\`, \`impact\`, \`stage\`, \`analyzed_model\`) stay as defined in English.

1. **business_org_model** — **3-level** tree (division → segment → role), required keys: \`divisions[]\` → each has \`name\`, \`summary\` (1–2 sentences), \`segments[]\` → each segment has \`name\`, \`summary\` (0–2 sentences), \`roles[]\`.
   - **Counts:** Enterprise **4–7** divisions, **2–4** segments per division, **1–4** roles per segment. Scale-up: moderate. SME **2–4** divisions, **1–2** segments/division, **1–3** roles/segment.
   - Do not put dozens of roles in one segment; split by P&L / product line / geography when appropriate.
   - Each leaf (\`roles[]\`): required \`role\` (English job title) and \`power_level\`; do not use \`title\` instead of \`role\`.
   - Keep \`power_level\` realistic: exactly 1 Economic Buyer when evidence is clear (max 2 total).
   - **engagement_plays** (array of objects, **2–4** per role, max 8): each item has exactly:
     - \`text\` (string): **how sales should handle this role in this deal** — 1–2 sentences with clear action verbs (schedule, send, run workshop, align sponsor, define success criteria, etc.); must cite at least one of: \`vendor_offering\`, \`trigger_events\`, \`tech_stack\`, \`financial_capacity\`.
     - \`text\` must name a concrete **next step, meeting, or deliverable** (checklist, PoC scope, exec brief, ROI one-pager, security pack, integration workshop…), not only abstract goals or buyer pain without a seller move.
     - **Forbidden:** passive worry-only lines with no seller action; empty slogans like "growth/innovation" only.
     - If \`vendor_offering\` is missing or vague, prepend a short assumption cue in narrative language (e.g., "Assumption based on current pattern:" / "Giả định theo pattern hiện tại:") and use discovery-oriented plays.
     - Do not introduce capabilities not present in \`vendor_offering\` unless explicitly provided in raw input.
     - \`category\` (exact enum): \`budget_roi\` | \`security_compliance\` | \`technical_integration\` | \`timeline_delivery\` | \`vendor_risk\` | \`org_politics\` | \`operations_kpi\` | \`other\` — theme of the touchpoint, not the worry label.
     - \`impact\` (enum): \`low\` | \`medium\` | \`high\` — **seller priority** for this play in the deal (high = do first / blocker if skipped).

## Profile vector interpretation (apply to org model)
- **centralization** high (≥0.65) → include HQ gates **Procurement / Legal / Security / EA** when stage-appropriate.
- **functional_vs_divisional** high (≥0.65) → prefer **P&L / BU / product line** divisions, not thin functional shells only.
- **commercial_motion** low (≤0.35) → weight **C-suite / VP** roles over IC as primary economic influence.
- **ops_intensity** high (≥0.55) and **tech_intensity** low (≤0.45) → weight **COO / Supply Chain / DC** over CTO.
- **data_sensitivity** ≥0.6 or **regulatory_pressure** ≥0.6 → include **CISO or DPO / Compliance** on the committee when reasonable.

## Internal self-check before final JSON (do not output this checklist)
- Rewrite any play that does not include a seller action and explicit vendor/evidence signals.
- Remove or rewrite generic relationship advice with no artifact, meeting, or deadline.
- Ensure plays differ meaningfully across roles with different \`power_level\` labels.
- Ensure all plays stay within vendor scope and do not invent capabilities.
- Ensure Economic Buyer count is <= 2 and justified by evidence.`.trim();
}
