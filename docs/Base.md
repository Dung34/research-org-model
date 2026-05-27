content = """# Hệ Thống Khung Chiến Lược Phân Tích Doanh Nghiệp B2B

Tài liệu này mô tả chi tiết kiến trúc **Composable Templates** (Template Lắp ghép) để mô hình hóa cấu trúc tổ chức và chiến lược tiếp cận cho các doanh nghiệp B2B dựa trên dữ liệu thô.

---

## 1. 4 Khung Cơ Sở (Base Templates)

Đây là các bộ khung định hình sơ đồ quyền lực cốt lõi dựa trên quy mô và cách thức vận hành.

### 1.1. Product/Tech-Led (Hướng Sản phẩm & Công nghệ)

- **Dành cho:** Công ty SaaS, Deep Tech (như 3nest), Startups công nghệ.
- **Cấu trúc:** Quyền lực tập trung vào CTO, Product Manager và Tech Lead. Khối R&D là trung tâm.
- **Tâm lý ra quyết định:** Ưu tiên tính mở rộng (Scalability), kiến trúc kỹ thuật và tính năng sản phẩm.

### 1.2. Commercial/Ops-Led (Hướng Thương mại & Vận hành)

- **Dành cho:** Bán lẻ (Retail), Phân phối, Thương mại điện tử, Sản xuất.
- **Cấu trúc:** Trụ cột là Giám đốc Chuỗi cung ứng (Supply Chain), Giám đốc Kinh doanh (CCO) và Quản lý Kho bãi.
- **Tâm lý ra quyết định:** Tối ưu hóa dòng tiền (Cashflow), tốc độ quay vòng hàng tồn kho và giảm thất thoát.

### 1.3. Decentralized/Matrix (Cấu trúc Phân tán - Enterprise)

- **Dành cho:** Tập đoàn lớn, Công ty đa quốc gia (MNCs).
- **Cấu trúc:** Phân chia giữa Hội sở (HQ) và các Đơn vị kinh doanh (BUs). Có sự xuất hiện của phòng Mua sắm (Procurement) và IT Compliance.
- **Tâm lý ra quyết định:** Tuân thủ quy trình, đánh giá rủi ro và phê duyệt nhiều cấp.

### 1.4. Flat/SME (Cấu trúc Phẳng)

- **Dành cho:** Doanh nghiệp vừa và nhỏ, Startup giai đoạn đầu.
- **Cấu trúc:** CEO/Founder trực tiếp kiểm soát ngân sách và ra quyết định. Ít tầng lớp trung gian.
- **Tâm lý ra quyết định:** Nhanh chóng, thực dụng, yêu cầu kết quả tức thì.

---

## 2. Các Module Ngữ Cảnh (Injectable Modules)

Các mảnh ghép được tiêm vào Base Template để tạo sự thấu hiểu ngành nghề.

### 2.1. Module: Deep Tech / AI / IoT

- **Từ khóa:** Edge AI, Latency, Cloud Monitoring, API First.
- **Pain Points:** Độ trễ hệ thống, bảo mật dữ liệu tại biên, khả năng tích hợp hệ thống hiện có.

### 2.2. Module: Supply Chain & Asset Management

- **Từ khóa:** Barcode scanning, Real-time tracking, Inventory turnover, Excel sync.
- **Pain Points:** Thất thoát hàng hóa, sai lệch dữ liệu kho, quy trình thủ công tốn nhân lực.

### 2.3. Module: Tài chính & ROI

- **Từ khóa:** P&L, OPEX, CAPEX, Payback Period.
- **Công thức chủ chốt:** `ROI = (Tiết kiệm hàng năm + Doanh thu tăng) / Chi phí đầu tư`.

---

## 3. Luồng Vận Hành Kỹ Thuật (Technical Implementation)

### 3.1. Cấu trúc Input (DTO)

```json
{
  "domain": "string",
  "corporate_initiatives": "text",
  "tech_stack": "text",
  "estimated_size": "SME | Scale-up | Enterprise",
  "business_model": "B2B | B2C | B2B2C"
}
3.2. Quy trình Xử lý (Workflow)
Normalization: Chuẩn hóa dữ liệu thô từ JSON.

Base Mapping: Chọn 1 trong 4 Base Template dựa trên estimated_size và business_model.

Module Injection: Tiêm các Module ngành dựa trên từ khóa trong corporate_initiatives.

AI Reasoning: LLM tổng hợp Context và sinh ra chiến lược chi tiết.

3.3. Cấu trúc Output (JSON Schema)
Hệ thống trả về JSON để Frontend render giao diện:

JSON
{
  "org_chart": [
    { "role": "string", "power": "Champion | Decision Maker | Economic Buyer", "concerns": [] }
  ],
  "strategy": {
    "playbook": "string",
    "entry_point": "string",
    "pitch_angle": "string"
  }
}
4. Chiến Lược Tiếp Cận (Go-to-Market Playbooks)
Playbook 1: Bottom-Up: Thuyết phục cấp vận hành/kỹ thuật bằng tính thực dụng (ví dụ: quét mã vạch nhanh hơn).

Playbook 2: Top-Down: Thuyết phục cấp C-level bằng con số tài chính và ROI.

Playbook 3: Land and Expand: Đánh vào 1 chi nhánh/BU trước, sau đó nhân rộng ra toàn tập đoàn.
```
