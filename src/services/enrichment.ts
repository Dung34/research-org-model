import type { z } from "zod";
import type {
  EnrichedPartnershipInput,
  PartnershipInput,
} from "../schemas/partnership-input.schema.js";
import {
  BusinessModelSchema,
  EstimatedSizeSchema,
  parseProductsLines,
} from "../schemas/partnership-input.schema.js";

type EstimatedSize = z.infer<typeof EstimatedSizeSchema>;
type BusinessModel = z.infer<typeof BusinessModelSchema>;

const targetBlob = (i: PartnershipInput) =>
  `${i.target_domain} ${i.target_corporate_initiatives} ${i.target_trigger_events} ${i.target_tech_stack} ${i.target_financial_capacity} ${i.industry}`.toLowerCase();

export function enrichPartnershipInput(
  input: PartnershipInput,
): EnrichedPartnershipInput {
  const products_list = parseProductsLines(input.products);
  const text = targetBlob(input);
  let estimated_size: EstimatedSize = input.estimated_size ?? "SME";
  let business_model: BusinessModel = input.business_model ?? "B2B";
  let industry = input.industry?.trim() || "General B2B";

  if (!input.estimated_size) {
    if (/\b(enterprise|tập đoàn|mnc|global|10\s*000\+|10000\+)\b/i.test(text))
      estimated_size = "Enterprise";
    else if (/\b(scale-?up|series [bc]|vòng [bc]|500\+ nhân sự)\b/i.test(text))
      estimated_size = "Scale-up";
    else if (/\b(sme|nhỏ|startup|dưới 50|team nhỏ)\b/i.test(text))
      estimated_size = "SME";
  }

  if (!input.business_model) {
    if (/\b(b2c|consumer|người dùng cuối|retail|bán lẻ)\b/i.test(text))
      business_model = "B2C";
    else if (/\b(b2b2c|marketplace|platform)\b/i.test(text))
      business_model = "B2B2C";
  }

  if (!input.industry?.trim()) {
    if (/\b(ai|ml|iot|deep tech|edge)\b/i.test(text)) industry = "Deep Tech / AI";
    else if (/\b(retail|supply|warehouse|inventory|logistics)\b/i.test(text))
      industry = "Retail / Supply Chain";
    else if (/\b(fintech|bank|payment)\b/i.test(text)) industry = "Fintech";
  }

  return { ...input, products_list, estimated_size, business_model, industry };
}
