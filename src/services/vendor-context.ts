import type { AnalyzeCompanyInput } from "../schemas/analyze-company.schema.js";

export function parseProductLines(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((x) => String(x).trim())
      .filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(/\n+|(?:\s*\|\s*)/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function normalizeVendorProducts(input: {
  vendor_products?: string[];
  vendor_offering?: string;
}): string[] {
  const fromList = parseProductLines(input.vendor_products);
  if (fromList.length > 0) return fromList;
  const legacy = (input.vendor_offering ?? "").trim();
  if (!legacy) return [];
  return parseProductLines(legacy);
}

export function deriveEffectiveOffering(
  products: string[],
  focusOn?: string,
): string {
  const base = products.join(" | ");
  const focus = (focusOn ?? "").trim();
  if (!focus) return base;
  return `${base} (focus emphasis: ${focus})`;
}

export function vendorOfferingBlob(input: AnalyzeCompanyInput): string {
  const products = normalizeVendorProducts(input);
  const focus = (input.vendor_focus_on ?? "").trim();
  const effective = deriveEffectiveOffering(products, focus);
  return `${effective} ${products.join(" ")} ${focus} ${input.vendor_offering ?? ""}`.toLowerCase();
}
