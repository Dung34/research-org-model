import type { EnrichedPartnershipInput } from "../schemas/partnership-input.schema.js";

function orNone(s: string | undefined): string {
  const t = (s ?? "").trim();
  return t || "(chưa cung cấp)";
}

function formatProductsList(list: string[]): string {
  if (!list.length) return "- (chưa cung cấp)";
  return list.map((p) => `  - ${p}`).join("\n");
}

/** Khối Input: company profile (products + strategic fields) + company target. */
export function buildPartnershipInputBlock(input: EnrichedPartnershipInput): string {
  return `## Company profile
- Products:
${formatProductsList(input.products_list)}
- Corporate Initiatives: ${orNone(input.corporate_initiatives)}
- Trigger Events: ${orNone(input.trigger_events)}
- Technology Stack: ${orNone(input.tech_stack)}
- Financial Capacity: ${orNone(input.financial_capacity)}

## Company target
- Domain / company: ${orNone(input.target_domain)}
- Corporate Initiatives: ${orNone(input.target_corporate_initiatives)}
- Trigger Events: ${orNone(input.target_trigger_events)}
- Technology Stack: ${orNone(input.target_tech_stack)}
- Financial Capacity: ${orNone(input.target_financial_capacity)}

## Server-inferred metadata (target — for strategic fit only)
- estimated_size: ${input.estimated_size}
- business_model: ${input.business_model}
- industry: ${input.industry}`.trim();
}

export function buildPartnershipUserPrompt(input: EnrichedPartnershipInput): string {
  const inputBlock = buildPartnershipInputBlock(input);
  return `Phân tích theo hướng dẫn system. Dưới đây là dữ liệu đầu vào từ form.

Input:

${inputBlock}

Nếu nhiều trường là "(chưa cung cấp)", bắt buộc điền missing_field_questions và additional_assumptions với confidence phù hợp trước khi hoàn thiện opportunities.

Trả về JSON partnership_analysis hoàn chỉnh.`.trim();
}
