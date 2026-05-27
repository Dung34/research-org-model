# Demo Integration Guide (for Existing Projects)

Tài liệu này giúp dev tích hợp nhanh logic Sales Map vào dự án sẵn có, với input chuẩn:

- `listProduct` (CompanyProfile)
- `focus_on`
- `Corporate Initiatives`
- `Trigger Events`
- `Technology Stack`
- `Financial Capacity`

Tài liệu cũng ghi rõ **System Prompt** và **User Prompt** đang dùng trong demo hiện tại.

---

## 1) Input Contract (đề xuất cho dự án hiện có)

Nếu dự án của bạn đã có DTO khác tên field, chỉ cần map về contract sau trước khi gọi model:

```json
{
  "listProduct": ["Edge monitoring SaaS", "IoT security gateway"],
  "focus_on": "Edge monitoring SaaS",
  "corporate_initiatives": "Expand edge monitoring platform, API-first integrations",
  "trigger_events": "Series A, OEM partnership",
  "technology_stack": "Kubernetes, MQTT, TimescaleDB",
  "financial_capacity": "PoC budget 20k USD",
  "output_language": "vi"
}
```

### Mapping sang field nội bộ demo

| Input dự án | Field nội bộ hiện tại |
|---|---|
| `listProduct` | `vendor_products` |
| `focus_on` | `vendor_focus_on` |
| `corporate_initiatives` | `corporate_initiatives` |
| `trigger_events` | `trigger_events` |
| `technology_stack` | `tech_stack` |
| `financial_capacity` | `financial_capacity` |

`effective_offering` được suy tự động:
- Có `focus_on` -> dùng `focus_on`
- Không có `focus_on` -> join toàn bộ `listProduct`

---

## 2) API Flow để áp dụng vào dự án hiện có

1. Validate input
2. Map field theo bảng trên
3. Enrich context (size/model/industry nếu có)
4. Build User Prompt context
5. Gọi LLM với Structured Output schema
6. Parse + normalize kết quả
7. Trả JSON cho UI/CRM

Pseudo-code:

```ts
const mapped = {
  vendor_products: body.listProduct ?? [],
  vendor_focus_on: body.focus_on ?? "",
  corporate_initiatives: body.corporate_initiatives ?? "",
  trigger_events: body.trigger_events ?? "",
  tech_stack: body.technology_stack ?? "",
  financial_capacity: body.financial_capacity ?? "",
  // giữ các field khác nếu dự án bạn có
};

const enriched = enrich(mapped);
const systemPrompt = buildOrgSystemPrompt(enriched.output_language ?? "vi");
const userPrompt = buildPromptContext(enriched);

const result = await llm.structured({
  system: systemPrompt,
  user: userPrompt,
  schema: SimulationOutputSchema
});
```

---

## 3) System Prompt đang sử dụng (current)

Nguồn code: `src/prompts/org-simulator-prompts.ts`

```text
You are an enterprise sales strategist: build a **detailed sales map for outreach** (NOT a full corporate org chart).

Task: read the user message (Overview base + Profile vector + vendor + target + industry rules). Return **one** JSON object: `company_overview`, `business_org_model`, optional `sales_map_meta`.

STRICT LANGUAGE CONTROL:
- If output_language=vi: narrative strings MUST be professional Vietnamese B2B.
- Keep English job titles in `role`.
- `power_level` labels MUST stay English: Entry Point / Champion, Gatekeeper, Decision Maker, Economic Buyer.
- Enum keys/values remain English (`type`, `severity`, `stage`, `analyzed_model`).

PRIMARY GOAL:
Map only stakeholders who directly use, operate, or procure `effective_offering`.

FILTER RULE:
- Include ONLY departments/roles tied to using, operating, or buying the offering.
- Exclude HR, Marketing, generic Legal/Finance unless they gate this purchase.
- If a division has zero relevant roles, omit it.
- Follow [INDUSTRY SPECIFIC ADAPTATION] from user context.

BUSINESS_ORG_MODEL RULES:
- 3-level tree: division -> segment -> role.
- Each role has: `role`, `power_level`, `engagement_plays` (exactly 2), `usage_risks` (1-3).
- `engagement_plays`:
  - `opening_message`: knock/hook message
  - `proof_collateral`: what document/data to present
- Plays must reference `effective_offering`, `trigger_events`, `tech_stack`, or `financial_capacity`.
- `usage_risks`: each item has `risk`, `mitigation`, `severity` (low|medium|high), with actionable mitigation.
- Keep Economic Buyer realistic (prefer 1, max 2).
- Do not invent capabilities outside vendor_products/effective_offering.
```

> Ghi chú: Trong runtime thật, system prompt còn ghép thêm `languageDirective()` và `Output quality contract`.

---

## 4) User Prompt đang sử dụng (current template)

Nguồn code: `src/services/context-builder.ts`

Backend dựng user prompt theo template này:

```text
## Overview base (code-derived)
- domain: <domain>
- stage: <estimated_size>
- analyzed_model: <business_model>

## Profile vector
- centralization: <0..1>
- functional_vs_divisional: <0..1>
- decision_speed: <0..1>
- commercial_motion: <0..1>
- budget_horizon: <0..1>
- change_appetite: <0..1>
- tech_intensity: <0..1>
- ops_intensity: <0..1>
- data_sensitivity: <0..1>
- regulatory_pressure: <0..1>

## Vendor context (seller)
- vendor_products:
  - <product 1>
  - <product 2>
- focus_on: <focus_on or empty>
- effective_offering: <derived offering scope>
- relationship_to_target: <optional>

Offering scope rule:
Plays and department filter MUST align with effective_offering.
Do not invent product capabilities outside listed products.

## [INDUSTRY SPECIFIC ADAPTATION]
<block theo archetype ngành>

## Target company
- corporate_initiatives: <...>
- trigger_events: <...>
- tech_stack: <...>
- financial_capacity: <...>

## power_level labels
Entry Point / Champion, Gatekeeper, Decision Maker, Economic Buyer

## Output quality contract
<constraints về số lượng division/role, 2 plays, 1-3 risks>
```

---

## 5) Output Structure cần giữ khi tích hợp

```json
{
  "company_overview": {
    "name": "string",
    "domain": "string",
    "analyzed_model": "B2B | B2C | B2B2C",
    "stage": "SME | Scale-up | Enterprise"
  },
  "business_org_model": {
    "divisions": [
      {
        "name": "string",
        "summary": "string",
        "segments": [
          {
            "name": "string",
            "summary": "string",
            "roles": [
              {
                "role": "string",
                "power_level": "Entry Point / Champion | Gatekeeper | Decision Maker | Economic Buyer",
                "engagement_plays": [
                  { "type": "opening_message", "text": "string" },
                  { "type": "proof_collateral", "text": "string" }
                ],
                "usage_risks": [
                  {
                    "risk": "string",
                    "mitigation": "string",
                    "severity": "low | medium | high"
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  },
  "sales_map_meta": {
    "offering_scope": "string",
    "industry_archetype": "string",
    "excluded_rationale": "string"
  }
}
```

---

## 6) Tác dụng trong demo cho team Sales

- Biết **ai tiếp cận đầu tiên** theo power level
- Có **2 hành động rõ ràng** cho mỗi role:
  - thông điệp mở cửa
  - tài liệu/dữ liệu thuyết phục
- Có thêm **usage_risks** để chuẩn bị trước khi khách go-live

---

## 7) Checklist tích hợp nhanh cho dev

- [ ] Map đúng 6 field input business (`listProduct`, `focus_on`, initiatives, triggers, stack, finance)
- [ ] Derive `effective_offering` đúng rule
- [ ] Dùng structured output schema, không parse text tự do
- [ ] Bắt buộc normalize output (`power_level`, `engagement_plays`, `usage_risks`)
- [ ] Log prompt + response mẫu trong môi trường dev để tuning

---

## 8) File tham chiếu trong repo demo

- `src/prompts/org-simulator-prompts.ts`
- `src/services/context-builder.ts`
- `src/schemas/analyze-company.schema.ts`
- `src/schemas/simulation-output.schema.ts`
- `src/services/organization-simulator.service.ts`

