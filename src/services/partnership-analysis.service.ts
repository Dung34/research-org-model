import OpenAI from "openai";
import type { EnrichedPartnershipInput } from "../schemas/partnership-input.schema.js";
import { PartnershipAnalysisSchema } from "../schemas/partnership-analysis.schema.js";
import {
  buildPartnershipSystemPrompt,
} from "../prompts/partnership-strategy-prompts.js";
import { buildPartnershipUserPrompt } from "./partnership-context-builder.js";
import { chatCompletionStructured } from "./structured-chat-completion.js";

function getModel(): string {
  return (process.env.OPENAI_MODEL ?? "gpt-4o-mini").trim() || "gpt-4o-mini";
}

export async function analyzePartnership(
  client: OpenAI,
  input: EnrichedPartnershipInput,
): Promise<ReturnType<typeof PartnershipAnalysisSchema.parse>> {
  const model = getModel();
  const systemPrompt = buildPartnershipSystemPrompt();
  const userContent = buildPartnershipUserPrompt(input);

  const parsed = await chatCompletionStructured(client, {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
    schema: PartnershipAnalysisSchema,
    schemaName: "partnership_analysis",
  });

  return PartnershipAnalysisSchema.parse(parsed);
}
