import { z } from "zod";

export const EstimatedSizeSchema = z.enum(["SME", "Scale-up", "Enterprise"]);
export const BusinessModelSchema = z.enum(["B2B", "B2C", "B2B2C"]);
export const OutputLanguageSchema = z.enum(["en", "vi"]).default("en");

/** Payload từ client — các trường enrichment có thể bỏ trống, server sẽ suy luận thô. */
export const AnalyzeCompanyBodySchema = z.object({
  domain: z.string().min(1, "domain không được rỗng"),
  corporate_initiatives: z.string().min(1),
  trigger_events: z.string().optional().default(""),
  tech_stack: z.string().optional().default(""),
  financial_capacity: z.string().optional().default(""),
  estimated_size: EstimatedSizeSchema.optional(),
  business_model: BusinessModelSchema.optional(),
  industry: z.string().optional().default(""),
  /** Bạn đang bán/cung cấp gì cho target (loại deal, ACV, motion). Thiếu → Economic Buyer chỉ là giả thuyết. */
  vendor_offering: z.string().optional().default(""),
  /** Quan hệ hiện có với target (nếu có): đã gặp ai, PoC, đối tác, cold. */
  relationship_to_target: z.string().optional().default(""),
  /** Narrative JSON strings: en = English, vi = Vietnamese. Schema enums stay English. */
  output_language: OutputLanguageSchema,
});

export type AnalyzeCompanyInput = z.infer<typeof AnalyzeCompanyBodySchema>;

export type EnrichedCompanyInput = AnalyzeCompanyInput & {
  estimated_size: z.infer<typeof EstimatedSizeSchema>;
  business_model: z.infer<typeof BusinessModelSchema>;
  industry: string;
};
