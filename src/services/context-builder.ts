import type { EnrichedCompanyInput } from "../schemas/analyze-company.schema.js";
import { resolveVendorContext } from "../schemas/analyze-company.schema.js";
import { buildOutputQualityContract } from "../prompts/org-simulator-prompts.js";
import { buildIndustryAdaptationBlock } from "../prompts/industry-adaptation.js";
import {
  deriveOverviewBase,
  formatOverviewBaseBlock,
  formatProfileVectorBlock,
  scoreOrgProfile,
} from "./org-profile.js";

export function buildPromptContext(input: EnrichedCompanyInput): string {
  const overviewBase = deriveOverviewBase(input);
  const profile = scoreOrgProfile(input);
  const outputLanguage = input.output_language ?? "en";
  const outputQuality = buildOutputQualityContract(outputLanguage);
  const industryBlock = buildIndustryAdaptationBlock(input.industry_archetype);
  const { products, focusOn, effectiveOffering } = resolveVendorContext(input);
  const narrativeNote =
    outputLanguage === "vi"
      ? "Tiếng Việt cho summary/engagement_plays; English job titles trong `role`; power_level labels tiếng Anh"
      : "English narrative";

  const focusBlock = focusOn
    ? `- **focus_on**: ${focusOn}\n- **effective_offering** (always bounded by vendor_products): ${effectiveOffering}\n- **focus_rule**: Prioritize this focus only when it is related to vendor_products (use-case, pain point, segment, or capability). If not related, ignore focus_on and use full vendor_products scope.`
    : `- **focus_on**: *(không có — dùng toàn bộ danh sách sản phẩm)*\n- **effective_offering**: ${effectiveOffering}`;

  return `
${formatOverviewBaseBlock(overviewBase)}

${formatProfileVectorBlock(profile)}

## Vendor context (công ty bạn — seller)
- **vendor_products**:
${products.map((p) => `  - ${p}`).join("\n")}
${focusBlock}
- **relationship_to_target**: ${(input.relationship_to_target ?? "").trim() || "*(none)*"}

**Offering scope rule:** Plays and department filter MUST align with \`effective_offering\`. Do not invent product capabilities outside listed products.

${industryBlock}

## Target company (công ty mục tiêu — ${narrativeNote})
- domain: ${input.domain}
- corporate_initiatives: ${input.corporate_initiatives}
- trigger_events: ${input.trigger_events || "(none)"}
- tech_stack: ${input.tech_stack || "(none)"}
- financial_capacity: ${input.financial_capacity || "(none)"}
- estimated_size (server-inferred): ${input.estimated_size}
- business_model (server-inferred): ${input.business_model}
- industry (server-inferred): ${input.industry}
- industry_archetype: ${input.industry_archetype}

## power_level (exact English labels in JSON)
**Entry Point / Champion**, **Gatekeeper**, **Decision Maker**, **Economic Buyer**.

${outputQuality}
`.trim();
}
