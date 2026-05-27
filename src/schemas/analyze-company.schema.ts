import { z } from "zod";
import {
  deriveEffectiveOffering,
  normalizeVendorProducts,
} from "../services/vendor-context.js";
import type { IndustryArchetype } from "../prompts/industry-adaptation.js";

export const EstimatedSizeSchema = z.enum(["SME", "Scale-up", "Enterprise"]);
export const BusinessModelSchema = z.enum(["B2B", "B2C", "B2B2C"]);
export const OutputLanguageSchema = z.enum(["en", "vi"]).default("en");

const analyzeCompanyInner = z.object({
  domain: z.string().min(1, "domain không được rỗng"),
  corporate_initiatives: z.string().min(1),
  trigger_events: z.string().optional().default(""),
  tech_stack: z.string().optional().default(""),
  financial_capacity: z.string().optional().default(""),
  estimated_size: EstimatedSizeSchema.optional(),
  business_model: BusinessModelSchema.optional(),
  industry: z.string().optional().default(""),
  /** Danh sách sản phẩm/giải pháp công ty bạn cung cấp. */
  vendor_products: z.array(z.string().min(1)).min(1, "Cần ít nhất một sản phẩm"),
  /** Optional — nếu trống, effective_offering = toàn bộ vendor_products. */
  vendor_focus_on: z.string().optional().default(""),
  /** @deprecated — map sang vendor_products khi client cũ gửi. */
  vendor_offering: z.string().optional().default(""),
  relationship_to_target: z.string().optional().default(""),
  output_language: OutputLanguageSchema,
});

/** Payload từ client — enrichment server-side khi thiếu size/model/industry. */
export const AnalyzeCompanyBodySchema = z.preprocess((raw) => {
  const o =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? ({ ...(raw as Record<string, unknown>) } as Record<string, unknown>)
      : {};
  let products = parseProductLinesField(o.vendor_products);
  if (products.length === 0) {
    products = parseProductLinesField(o.vendor_offering);
  }
  return { ...o, vendor_products: products };
}, analyzeCompanyInner);

function parseProductLinesField(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x).trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(/\n+|(?:\s*\|\s*)/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export type AnalyzeCompanyInput = z.infer<typeof AnalyzeCompanyBodySchema>;

export type EnrichedCompanyInput = AnalyzeCompanyInput & {
  estimated_size: z.infer<typeof EstimatedSizeSchema>;
  business_model: z.infer<typeof BusinessModelSchema>;
  industry: string;
  industry_archetype: IndustryArchetype;
  effective_offering: string;
};

export function resolveVendorContext(input: AnalyzeCompanyInput): {
  products: string[];
  focusOn: string;
  effectiveOffering: string;
} {
  const products = normalizeVendorProducts(input);
  const focusOn = (input.vendor_focus_on ?? "").trim();
  return {
    products,
    focusOn,
    effectiveOffering: deriveEffectiveOffering(products, focusOn),
  };
}
