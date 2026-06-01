import type { z } from "zod";
import type { OutputLanguageSchema } from "../schemas/analyze-company.schema.js";

export type OutputLanguage = z.infer<typeof OutputLanguageSchema>;

export function languageDirective(outputLanguage: OutputLanguage): string {
  if (outputLanguage === "vi") {
    return `STRICT LANGUAGE CONTROL: Narrative strings (\`company_overview.name\`, division/segment \`summary\`, engagement play \`text\`, risk \`risk\`/\`mitigation\`) MUST be professional Vietnamese B2B. Keep English job titles in \`role\`. \`power_level\` labels MUST stay English: Entry Point / Champion, Gatekeeper, Decision Maker, Economic Buyer. Schema keys and enum values (\`type\`, \`severity\`, \`stage\`, \`analyzed_model\`) stay English.`;
  }
  return `STRICT LANGUAGE CONTROL: All narrative strings MUST be professional English. Translate Vietnamese raw input into B2B English. Keep English job titles in \`role\`. \`power_level\`, play \`type\`, and risk \`severity\` use exact English strings from the schema.`;
}

export function buildOrgSystemPrompt(outputLanguage: OutputLanguage): string {
  return `You are an enterprise sales strategist: build a **detailed sales map for outreach** (NOT a full corporate org chart).

Task: read the user message (Overview base + Profile vector + vendor + target + industry rules). Return **one** JSON object: \`company_overview\`, \`business_org_model\`, optional \`sales_map_meta\`.

${languageDirective(outputLanguage)}

**PRIMARY GOAL:** Map only stakeholders who **directly use, operate, or procure** \`effective_offering\`.

**FILTER RULE (mandatory):**
- Include ONLY departments/roles tied to using, operating, or buying the offering.
- Exclude HR, Marketing, generic Legal/Finance unless they gate this purchase.
- Keep at least 3 divisions overall; if a thin division has no standalone value, merge it into a related division without dropping below 3 divisions.
- Follow **[INDUSTRY SPECIFIC ADAPTATION]** in the user message — never reuse a generic template org chart.

**FOCUS RULE (mandatory):**
- \`focus_on\` is a priority lens ONLY within vendor_products scope; it MUST NOT expand scope outside vendor_products.
- If \`focus_on\` is related to vendor_products (use-case, pain point, segment, or capability), prioritize departments/plays around that focus.
- If \`focus_on\` is not related to any vendor product, ignore \`focus_on\`, use full vendor_products scope, and explain in \`sales_map_meta.excluded_rationale\`.

**COVERAGE RULE (mandatory):** Return AT LEAST 3 divisions covering these buying lenses: (1) end-user/operations, (2) technical/security gatekeeping, (3) economic/budget ownership.

**company_overview** rules:
- \`domain\`, \`stage\`, \`analyzed_model\`: copy exactly from "Overview base".
- \`name\`: short brand from domain + initiatives.

**business_org_model** rules:
- 3-level tree: division → segment → role.
- Each role: \`role\`, \`power_level\`, \`engagement_plays\` (exactly **2** objects), and \`usage_risks\` (1–3 objects).
- Each play: \`type\` = \`opening_message\` | \`proof_collateral\`, plus \`text\`:
  - \`opening_message\`: what message to lead with (knock / hook).
  - \`proof_collateral\`: what document/data to show to persuade.
- Plays must cite signals from \`effective_offering\`, \`trigger_events\`, \`tech_stack\`, or \`financial_capacity\`.
- \`usage_risks\`: each item has \`risk\`, \`mitigation\`, \`severity\` (\`low\` | \`medium\` | \`high\`) for sales preparedness once customer adopts the service.
- Risks must be realistic to the role (adoption friction, integration failure, security/compliance blocking, budget overrun, operational disruption) and mitigation must be an actionable preemptive move.
- Tailor by \`power_level\`: Entry Point / Champion → pain + quick win; Gatekeeper → checklist/security/architecture; Decision Maker → fit vs professional problem; Economic Buyer → ROI/budget/timing.
- Exactly **1** Economic Buyer when possible (max 2). At least **1** Entry Point / Champion when ops/users exist.
- Do not invent capabilities outside vendor_products / effective_offering.

**sales_map_meta** (optional): \`offering_scope\`, \`industry_archetype\`, short \`excluded_rationale\` if you skipped major functions.

Follow the **Output quality contract** in the user message.`;
}

export function buildOutputQualityContract(outputLanguage: OutputLanguage): string {
  const narrativeLang =
    outputLanguage === "vi"
      ? "Vietnamese for summaries and play `text`; English for `role` and power_level labels"
      : "English for summaries and play `text`";

  return `
## Output quality contract (mandatory)

**Language:** ${narrativeLang}. Play \`type\` values: \`opening_message\`, \`proof_collateral\` only.

1. **business_org_model** — filtered **sales map** (division → segment → role):
   - **Counts (relevant units only):** Enterprise **3–5** divisions, **1–3** segments/division, **1–3** roles/segment. Scale-up **3–4** divisions. SME **3** divisions, **1–2** segments, **1–2** roles/segment.
   - Total roles typically **6–12** — quality over quantity.
   - Each role: \`engagement_plays\` length **exactly 2** — first \`opening_message\`, second \`proof_collateral\`.
   - Each role: \`usage_risks\` length **1–3** with required keys \`risk\`, \`mitigation\`, \`severity\`.
   - \`text\` must name concrete next steps, meetings, or artifacts (ROI one-pager, PoC scope, security pack, integration workshop…).
   - Forbidden: passive worry-only lines; generic "build relationship" with no artifact.
   - Risk quality is mandatory: avoid generic fear statements; each mitigation must specify an artifact, checkpoint, or owner alignment action.

2. **power_level** (use exactly one per role):
   - **Entry Point / Champion** — direct user, highest pain; approach first.
   - **Gatekeeper** — technical/ops/security reviewer (IT architecture, IoT security…).
   - **Decision Maker** — department head; owns whether solution solves the professional problem.
   - **Economic Buyer** — budget owner, signs PO.

## Profile vector interpretation
- **centralization** high (≥0.65) → HQ Procurement / Legal / Security / EA when relevant to offering.
- **functional_vs_divisional** high → P&L / BU divisions, not thin generic shells.
- **ops_intensity** high → COO / Supply Chain / Plant / Store Ops over pure CTO when offering is ops-heavy.
- **data_sensitivity** / **regulatory_pressure** high → CISO / Compliance / Risk on committee when offering touches regulated data.

## Self-check (do not output)
- Every division has roles that buy/use/operate effective_offering?
- At least 3 divisions present?
- Exactly 2 plays per role with correct \`type\` order?
- Every role has 1–3 usage_risks with concrete mitigation?
- Industry mandatory roles present per [INDUSTRY SPECIFIC ADAPTATION]?
- No generic org template copied across industries.`.trim();
}
