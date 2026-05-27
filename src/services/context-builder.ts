import type { EnrichedCompanyInput } from "../schemas/analyze-company.schema.js";
import { buildOutputQualityContract } from "../prompts/org-simulator-prompts.js";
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
  const narrativeNote =
    outputLanguage === "vi"
      ? "Vietnamese narrative for summaries/engagement_plays; English enums and job titles in `role`"
      : "English narrative";

  return `
${formatOverviewBaseBlock(overviewBase)}

${formatProfileVectorBlock(profile)}

## Vendor context (you — seller researching / selling into the target)
- **vendor_offering** (what you sell, ACV/pilot/enterprise motion, buyer persona in target): ${(input.vendor_offering ?? "").trim() || "*(NOT PROVIDED — Economic Buyer in org chart is a reference hypothesis only)*"}
- **relationship_to_target** (who you have met, PoC, cold, partner…): ${(input.relationship_to_target ?? "").trim() || "*(none)*"}

**Note:** Without a concrete \`vendor_offering\`, you cannot know the final PO signatory. When missing: still model a buying committee from the **Profile vector**, but Economic Buyer engagement plays should use **"assumption based on pattern"** and discovery-oriented next steps.

## Raw company input (must surface in engagement_plays — ${narrativeNote})
- domain: ${input.domain}
- corporate_initiatives: ${input.corporate_initiatives}
- trigger_events: ${input.trigger_events || "(none)"}
- tech_stack: ${input.tech_stack || "(none)"}
- financial_capacity: ${input.financial_capacity || "(none)"}
- estimated_size (server-inferred): ${input.estimated_size}
- business_model (server-inferred): ${input.business_model}
- industry (server-inferred): ${input.industry}

## power_level (use these English labels in JSON)
**Economic Buyer**, **Decision Maker**, **Champion**, **Influencer**, **Gatekeeper**.

${outputQuality}
`.trim();
}
