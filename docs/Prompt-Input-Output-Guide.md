# Sales Map Prompt & Schema Guide

Tài liệu này mô tả đầy đủ:
- **System Prompt** đang điều khiển AI
- **User Prompt context** được backend dựng tự động
- **Input structure** từ frontend/API
- **Output structure** trả về
- **Cách dùng** và **tác dụng thực tế** cho team Sales

---

## 1) Mục tiêu hệ thống

Hệ thống sinh ra một **Sales Map** (không phải org chart tổng quát), tập trung vào:
- Vai trò/phòng ban **liên quan trực tiếp** đến việc dùng, vận hành, mua giải pháp
- Phân loại quyền lực mua hàng (`power_level`)
- Kịch bản tiếp cận theo vai trò (`engagement_plays`)
- Rủi ro sử dụng dịch vụ và cách giảm thiểu (`usage_risks`)

---

## 2) Prompt Architecture

### 2.1 System Prompt (vai trò + luật cứng)

Nguồn: `src/prompts/org-simulator-prompts.ts`

System Prompt định nghĩa:
- Vai trò AI: `enterprise sales strategist`
- Mục tiêu chính: tạo **detailed sales map for outreach**
- Luật lọc: chỉ giữ unit liên quan `effective_offering`
- Luật output: trả về JSON theo schema (`company_overview`, `business_org_model`, optional `sales_map_meta`)
- Luật ngôn ngữ:
  - Narrative strings theo `output_language` (`vi` hoặc `en`)
  - Job title trong `role` giữ tiếng Anh
  - Enum (`power_level`, `type`, `severity`, `stage`, `analyzed_model`) giữ đúng giá trị tiếng Anh
- Luật chất lượng:
  - Mỗi role có đúng 2 engagement plays
  - Mỗi role có 1-3 usage risks
  - Rủi ro phải có mitigation cụ thể (artifact/checkpoint/owner alignment)

### 2.2 User Prompt Context (dữ liệu động từ backend)

Nguồn: `src/services/context-builder.ts`

Backend tự dựng user prompt gồm các khối:
1. **Overview base**: `domain`, `stage`, `analyzed_model`
2. **Profile vector**: 10 trục tổ chức (prior)
3. **Vendor context**:
   - `vendor_products`
   - `focus_on`
   - `effective_offering`
   - `relationship_to_target`
4. **Offering scope rule**: không bịa capability ngoài sản phẩm
5. **Industry adaptation block**: ép theo archetype ngành
6. **Target company raw input**
7. **Power level labels**
8. **Output quality contract**

=> Nhờ đó model vừa có luật cứng (system) vừa có ngữ cảnh thực tế (user).

---

## 3) Input Structure

Nguồn schema: `src/schemas/analyze-company.schema.ts`

## 3.1 Request body (`POST /api/analyze`)

```json
{
  "domain": "example.com",
  "corporate_initiatives": "Expand API platform and reduce onboarding time",
  "trigger_events": "Series B, new strategic partner",
  "tech_stack": "Kubernetes, Node.js, PostgreSQL",
  "financial_capacity": "PoC budget 30k USD",
  "vendor_products": ["Product A", "Product B"],
  "vendor_focus_on": "Product A",
  "relationship_to_target": "Cold outbound",
  "output_language": "vi"
}
```

### 3.2 Required vs optional

- Required:
  - `domain`
  - `corporate_initiatives`
  - `vendor_products` (ít nhất 1 item)
  - `output_language` (`en` | `vi`)
- Optional:
  - `trigger_events`, `tech_stack`, `financial_capacity`
  - `vendor_focus_on`, `relationship_to_target`
  - `estimated_size`, `business_model`, `industry` (thường để server enrich)

### 3.3 Rule `focus_on`

- Nếu có `vendor_focus_on` => `effective_offering = vendor_focus_on`
- Nếu không có => `effective_offering = join(vendor_products, " | ")`

### 3.4 Backward compatibility

- `vendor_offering` cũ vẫn được parse và map sang `vendor_products` nếu cần.

---

## 4) Enrichment Layer

Nguồn: `src/services/enrichment.ts`

Server tự suy luận (nếu thiếu):
- `estimated_size` (`SME` | `Scale-up` | `Enterprise`)
- `business_model` (`B2B` | `B2C` | `B2B2C`)
- `industry`
- `industry_archetype` (từ `src/prompts/industry-adaptation.ts`)
- `effective_offering`

Mục đích:
- Chuẩn hóa input
- Giảm phụ thuộc vào dữ liệu user nhập đủ 100%
- Tăng chất lượng prompt context cho model

---

## 5) Output Structure

Nguồn schema: `src/schemas/simulation-output.schema.ts`

```json
{
  "company_overview": {
    "name": "Acme",
    "domain": "acme.com",
    "analyzed_model": "B2B",
    "stage": "Enterprise"
  },
  "business_org_model": {
    "divisions": [
      {
        "name": "Operations",
        "summary": "....",
        "segments": [
          {
            "name": "Store Operations",
            "summary": "....",
            "roles": [
              {
                "role": "Head of Store Operations",
                "power_level": "Decision Maker",
                "engagement_plays": [
                  {
                    "type": "opening_message",
                    "text": "..."
                  },
                  {
                    "type": "proof_collateral",
                    "text": "..."
                  }
                ],
                "usage_risks": [
                  {
                    "risk": "...",
                    "mitigation": "...",
                    "severity": "medium"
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
    "offering_scope": "...",
    "industry_archetype": "...",
    "excluded_rationale": "..."
  }
}
```

### 5.1 `power_level` enum

- `Entry Point / Champion`
- `Gatekeeper`
- `Decision Maker`
- `Economic Buyer`

### 5.2 `engagement_plays`

- Exactly 2 item:
  1. `opening_message`
  2. `proof_collateral`

### 5.3 `usage_risks`

- 1-3 item mỗi role
- Mỗi item bắt buộc:
  - `risk`
  - `mitigation`
  - `severity` (`low` | `medium` | `high`)

---

## 6) Cách dùng (runtime flow)

1. Frontend gửi form data lên `POST /api/analyze`
2. Server validate input bằng Zod
3. Server enrich dữ liệu thiếu
4. Server dựng prompt context
5. Gọi OpenAI với structured JSON schema
6. Parse + normalize output
7. Trả JSON cho UI để render Tree/Map/PDF

---

## 7) Tác dụng thực tế cho Sales

### 7.1 Trong giai đoạn tiếp cận
- Biết **ai cần tiếp cận trước**
- Biết **nói gì** cho đúng persona (`opening_message`)
- Biết **mang tài liệu gì** để đẩy deal (`proof_collateral`)

### 7.2 Trong giai đoạn triển khai/adoption
- Có danh sách `usage_risks` để dự báo tình huống
- Có `mitigation` để chuẩn bị trước (checklist, workshop, owner alignment)
- Giảm rủi ro bất ngờ khi đi từ sale sang delivery

### 7.3 Trong phối hợp nội bộ
- Sales / Pre-sales / PM có cùng một bản đồ quyết định
- Tránh tranh luận mơ hồ vì output đã có cấu trúc rõ ràng

---

## 8) Giới hạn hiện tại

- Chưa sinh phần executive summary / next steps chi tiết (Phase A mở rộng)
- `sales_map_meta` hiện còn gọn (3 field)
- Heuristic enrichment theo regex, chưa kết nối data source ngoài

---

## 9) Gợi ý mở rộng tiếp theo

- Thêm `sales_map_meta.executive_summary`, `clarifying_questions`, `next_steps`
- Thêm `org_model_fit` validator (score + warnings)
- Thêm `dominant_logic` cho lớp org research

---

## 10) File tham chiếu chính

- `src/prompts/org-simulator-prompts.ts`
- `src/services/context-builder.ts`
- `src/schemas/analyze-company.schema.ts`
- `src/schemas/simulation-output.schema.ts`
- `src/services/enrichment.ts`
- `src/services/organization-simulator.service.ts`
- `src/prompts/industry-adaptation.ts`

