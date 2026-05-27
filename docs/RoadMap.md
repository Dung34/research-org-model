1. Dữ liệu đầu vào (Input Payload)Input sẽ là một JSON object chứa các thông tin thô thu thập được từ doanh nghiệp. Trên backend, bạn có thể định nghĩa nó bằng một DTO (Data Transfer Object) để validate dữ liệu trước khi xử lý.TypeScript// CompanyAnalyzer.dto.ts
   export class AnalyzeCompanyDto {
   domain: string; // VD: "3nestinvest.com"
   corporate_initiatives: string; // Tầm nhìn, chiến lược thô
   trigger_events: string; // Các sự kiện gần đây (nhận vốn, lên báo, ký đối tác)
   tech_stack: string; // Công nghệ đang sử dụng (nếu có)
   financial_capacity: string; // Quy mô tài chính, ngân sách

// Các trường do hệ thống tự làm giàu thêm (Data Enrichment)
estimated_size: "SME" | "Scale-up" | "Enterprise";
business_model: "B2B" | "B2C" | "B2B2C";
industry: string; // VD: "Deep Tech", "Retail"
} 2. Luồng hoạt động hệ thống (Workflow Architecture)Luồng này kết hợp giữa xử lý logic thông thường và khả năng suy luận của LLM, giúp hệ thống chạy ổn định và dễ scale.Bước 1: Tiếp nhận & Kiểm duyệt (Client $\rightarrow$ Controller)Giao diện người dùng gửi payload chứa AnalyzeCompanyDto xuống API. Backend tiếp nhận, chạy qua các pipe validation để đảm bảo dữ liệu không bị rỗng hoặc sai định dạng.Bước 2: Chuẩn bị Ngữ cảnh (Service Layer $\rightarrow$ Template Mapping)Hệ thống phân tích các trường estimated_size, business_model, và industry để map vào Database (PostgreSQL).Lấy ra Base_Template tương ứng (VD: Enterprise Decentralized).Lấy ra các Domain_Modules liên quan (VD: Supply Chain Management, Edge AI).Trộn (Merge) Base Template, Domain Modules và Input thô thành một chuỗi Prompt Context hoàn chỉnh.Bước 3: Gọi LLM với Structured Outputs (AI Integration)Backend gửi Prompt Context cùng một System Instruction nghiêm ngặt gọi API của LLM (như GPT-4o hoặc DeepSeek). Quan trọng nhất: Cấu hình bắt buộc LLM phải trả về định dạng JSON (JSON mode / Function Calling) theo đúng Schema định trước, không sinh ra text tự do.Bước 4: Lưu trữ & Trả kết quả (Database $\rightarrow$ Client)Nhận JSON từ LLM, lưu kết quả phân tích vào Database thông qua TypeORM/Prisma để làm lịch sử (History) hoặc dùng làm dữ liệu RAG cho các tác vụ sau này. Trả dữ liệu về cho giao diện frontend hiển thị.3. Dữ liệu đầu ra (Structured Output)Output trả về từ API phải là một JSON phân cấp rõ ràng để frontend dễ dàng bóc tách và render (ví dụ: vẽ sơ đồ cây bằng thư viện UI, hoặc hiển thị các thẻ bài Playbook bằng Tailwind/Shadcn UI).JSON{
"company_overview": {
"name": "3nest",
"domain": "3nestinvest.com",
"analyzed_model": "B2B",
"stage": "Scale-up"
},
"simulated_org_chart": [
{
"role": "CEO",
"department": "C-Suite",
"power_level": "Economic Buyer",
"concerns": ["ROI", "Dòng tiền", "Tăng trưởng doanh thu"]
},
{
"role": "Solutions Architect / CTO",
"department": "Tech/Product",
"power_level": "Decision Maker",
"concerns": ["Khả năng mở rộng kiến trúc", "Tích hợp API", "Độ trễ Edge AI"]
},
{
"role": "Head of Partnerships",
"department": "Commercial",
"power_level": "Champion",
"concerns": ["Mở rộng hệ sinh thái Enabler", "Cross-selling"]
}
],
"go_to_market_strategy": {
"recommended_playbook": "Bottom-Up",
"entry_point": {
"target_role": "Solutions Architect",
"approach_angle": "Technical Pain Points"
},
"key_message_pitch": "Đề xuất tích hợp module X vào nền tảng Cloud Monitoring hiện tại để giảm 30% thời gian xử lý dữ liệu tại biên, tài liệu API sẵn sàng cho việc thử nghiệm PoC.",
"financial_hook": "Hệ thống giúp tối ưu quy trình, đạt điểm hòa vốn sau X tháng triển khai."
}
}
Với luồng xử lý này, khi dữ liệu được trả về frontend, bạn dự định sẽ dùng cơ chế lấy dữ liệu (fetching) thông thường, hay muốn triển khai thêm luồng state management (như Zustand kết hợp TanStack Query) để quản lý bộ nhớ đệm (cache) cho các bản phân tích tổ chức này?
