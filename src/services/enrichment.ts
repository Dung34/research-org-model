import type { z } from "zod";
import type { AnalyzeCompanyInput, EnrichedCompanyInput } from "../schemas/analyze-company.schema.js";
import { BusinessModelSchema, EstimatedSizeSchema } from "../schemas/analyze-company.schema.js";

type EstimatedSize = z.infer<typeof EstimatedSizeSchema>;
type BusinessModel = z.infer<typeof BusinessModelSchema>;

/** Gộp domain + các trường mô tả để suy estimated_size / business_model / industry khi client không gửi. */
const blob = (i: AnalyzeCompanyInput) =>
  `${i.domain} ${i.corporate_initiatives} ${i.trigger_events} ${i.financial_capacity} ${i.tech_stack} ${i.industry}`.toLowerCase();

export function enrichCompanyInput(input: AnalyzeCompanyInput): EnrichedCompanyInput {
  const text = blob(input);
  let estimated_size: EstimatedSize = input.estimated_size ?? "SME";
  let business_model: BusinessModel = input.business_model ?? "B2B";
  let industry = input.industry?.trim() || "General B2B";

  if (!input.estimated_size) {
    if (/\b(enterprise|tập đoàn|mnc|global|10\s*000\+|10000\+)\b/i.test(text)) estimated_size = "Enterprise";
    else if (/\b(scale-?up|series [bc]|vòng [bc]|500\+ nhân sự)\b/i.test(text)) estimated_size = "Scale-up";
    else if (/\b(sme|nhỏ|startup|dưới 50|team nhỏ)\b/i.test(text)) estimated_size = "SME";
  }

  if (!input.business_model) {
    if (/\b(b2c|consumer|người dùng cuối|retail|bán lẻ)\b/i.test(text)) business_model = "B2C";
    else if (/\b(b2b2c|marketplace|platform)\b/i.test(text)) business_model = "B2B2C";
  }

  if (!input.industry?.trim()) {
    if (/\b(ai|ml|iot|deep tech|edge)\b/i.test(text)) industry = "Deep Tech / AI";
    else if (/\b(retail|supply|warehouse|inventory|logistics)\b/i.test(text)) industry = "Retail / Supply Chain";
    else if (/\b(fintech|bank|payment)\b/i.test(text)) industry = "Fintech";
  }

  return { ...input, estimated_size, business_model, industry };
}
