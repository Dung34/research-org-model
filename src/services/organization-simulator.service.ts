import OpenAI from "openai";
import type { EnrichedCompanyInput } from "../schemas/analyze-company.schema.js";
import { SimulationOutputSchema } from "../schemas/simulation-output.schema.js";
import { buildOrgSystemPrompt } from "../prompts/org-simulator-prompts.js";
import { buildPromptContext } from "./context-builder.js";
import { archetypeDisplayLabel } from "../prompts/industry-adaptation.js";
import { deriveOverviewBase, scoreOrgProfile } from "./org-profile.js";
import { chatCompletionStructured } from "./structured-chat-completion.js";

function getModel(): string {
  return (process.env.OPENAI_MODEL ?? "gpt-4o-mini").trim() || "gpt-4o-mini";
}

export async function simulateOrganization(
  client: OpenAI,
  input: EnrichedCompanyInput,
): Promise<ReturnType<typeof SimulationOutputSchema.parse>> {
  const model = getModel();
  const outputLanguage = input.output_language ?? "en";

  if (process.env.DEBUG_ORG_PROFILE === "1") {
    console.debug(
      "[org_profile]",
      scoreOrgProfile(input),
      deriveOverviewBase(input),
    );
  }

  const userContent = buildPromptContext(input).trim();
  const systemPrompt = buildOrgSystemPrompt(outputLanguage);

  const parsed = await chatCompletionStructured(client, {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
    schema: SimulationOutputSchema,
    schemaName: "simulation_output",
  });

  const base = deriveOverviewBase(input);
  return SimulationOutputSchema.parse({
    ...parsed,
    company_overview: {
      ...parsed.company_overview,
      domain: base.domain,
      stage: base.stage,
      analyzed_model: base.analyzed_model,
    },
    sales_map_meta: {
      offering_scope:
        parsed.sales_map_meta?.offering_scope ?? input.effective_offering,
      industry_archetype:
        parsed.sales_map_meta?.industry_archetype ??
        archetypeDisplayLabel(input.industry_archetype),
      excluded_rationale: parsed.sales_map_meta?.excluded_rationale,
    },
  });
}
