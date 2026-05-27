import { z } from "zod";

export const EstimatedSizeSchema = z.enum(["SME", "Scale-up", "Enterprise"]);
export const BusinessModelSchema = z.enum(["B2B", "B2C", "B2B2C"]);

/** Tách textarea products: mỗi dòng một sản phẩm. */
export function parseProductsLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export const PartnershipInputSchema = z
  .object({
    products: z.string().min(1, "products không được rỗng"),
    corporate_initiatives: z.string().min(1),
    trigger_events: z.string().optional().default(""),
    tech_stack: z.string().optional().default(""),
    financial_capacity: z.string().optional().default(""),

    target_domain: z.string().min(1, "target_domain không được rỗng"),
    target_corporate_initiatives: z.string().min(1),
    target_trigger_events: z.string().optional().default(""),
    target_tech_stack: z.string().optional().default(""),
    target_financial_capacity: z.string().optional().default(""),

    estimated_size: EstimatedSizeSchema.optional(),
    business_model: BusinessModelSchema.optional(),
    industry: z.string().optional().default(""),
  })
  .superRefine((data, ctx) => {
    const list = parseProductsLines(data.products);
    if (list.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cần ít nhất một sản phẩm (mỗi dòng một mục)",
        path: ["products"],
      });
    }
  });

export type PartnershipInput = z.infer<typeof PartnershipInputSchema>;

export type EnrichedPartnershipInput = PartnershipInput & {
  products_list: string[];
  estimated_size: z.infer<typeof EstimatedSizeSchema>;
  business_model: z.infer<typeof BusinessModelSchema>;
  industry: string;
};
