export const INDUSTRY_ARCHETYPES = [
  "real_estate",
  "hospital",
  "retail_fnb",
  "it_software",
  "manufacturing_warehouse",
  "general",
] as const;

export type IndustryArchetype = (typeof INDUSTRY_ARCHETYPES)[number];

const ARCHETYPE_PATTERNS: { archetype: IndustryArchetype; re: RegExp }[] = [
  {
    archetype: "real_estate",
    re: /\b(real\s*estate|property|bất động sản|tòa nhà|building management|bql|facility management)\b/i,
  },
  {
    archetype: "hospital",
    re: /\b(hospital|bệnh viện|healthcare|clinic|phòng khám|y tế|medical center|hipaa|phi)\b/i,
  },
  {
    archetype: "retail_fnb",
    re: /\b(retail|bán lẻ|f&b|fnb|restaurant|nhà hàng|store operations|chuỗi cửa hàng|grocery|supermarket)\b/i,
  },
  {
    archetype: "it_software",
    re: /\b(software|saas|phần mềm|cntt|it services|dev shop|engineering org|scrum|product-led)\b/i,
  },
  {
    archetype: "manufacturing_warehouse",
    re: /\b(manufacturing|sản xuất|factory|nhà máy|warehouse|kho bãi|plant|logistics hub|wms)\b/i,
  },
];

export function detectIndustryArchetype(
  industry: string,
  textBlob: string,
): IndustryArchetype {
  const hay = `${industry} ${textBlob}`;
  for (const { archetype, re } of ARCHETYPE_PATTERNS) {
    if (re.test(hay)) return archetype;
  }
  return "general";
}

const ARCHETYPE_BLOCKS: Record<Exclude<IndustryArchetype, "general">, string> = {
  real_estate: `### Real estate / buildings (BẤT BUỘC)
- Phải có trong sales map (tên division/role theo ngữ cảnh): **Ban Quản lý (Property Management)**, **Kỹ sư trưởng (Chief Engineer / Head of M&E)**, **An ninh (Security / HSE)**.
- Không dùng template IT/SaaS generic nếu không liên quan offering.`,

  hospital: `### Hospital / healthcare (BẮT BUỘC)
- Phải có: **Khối Lâm sàng (Clinical Operations)**, **Quản lý Vật tư Y tế (Medical Equipment / Biomed)**, **Quản trị rủi ro (Risk Management / Quality & Safety)**.
- Gatekeeper thường gồm IT + Compliance; không bỏ qua nếu offering chạm dữ liệu bệnh nhân.`,

  retail_fnb: `### Retail / F&B (BẮT BUỘC)
- Phải có: **Khối Vận hành điểm bán (Store Operations)**, **Chuỗi cung ứng (Supply Chain / Distribution)**.
- Economic Buyer có thể ở Ops hoặc Finance tùy motion; ghi rõ trong plays.`,

  it_software: `### IT / Software (BẮT BUỘC)
- Phải có: **Delivery (Professional Services / CS Delivery)**, **Engineering / CTO office**, **Scrum Master / Agile Coach** (hoặc tương đương nếu không agile).
- Gatekeeper: Architecture / Security / Platform.`,

  manufacturing_warehouse: `### Manufacturing / warehouse (BẮT BUỘC)
- Phải có: **Quản đốc Nhà máy (Plant Manager)**, **Quản lý Kho (Warehouse Manager / DC Manager)**.
- Champion thường ở tuyến vận hành xưởng/kho gắn KPI OTIF, shrink, uptime.`,
};

export function buildIndustryAdaptationBlock(archetype: IndustryArchetype): string {
  if (archetype === "general") {
    return `## [INDUSTRY SPECIFIC ADAPTATION]
- Không khớp archetype chuẩn (BĐS, Bệnh viện, Bán lẻ/F&B, CNTT, Sản xuất/Kho).
- **Bắt buộc:** tự suy từ \`industry\` + initiatives — đặt tên phòng ban/chức danh đúng bản chất doanh nghiệp; **cấm** copy org chart mẫu chung (generic "IT Division", "Sales Dept" không chứng minh liên quan offering).
- Nếu giả định ngành, nêu ngắn trong division summary.`;
  }
  return `## [INDUSTRY SPECIFIC ADAPTATION] — archetype: **${archetype}**
${ARCHETYPE_BLOCKS[archetype]}
- **Tuyệt đối không** dùng chung một sơ đồ mẫu giữa các ngành; chỉ giữ phòng ban **liên quan trực tiếp** tới \`effective_offering\`.`;
}

export function archetypeDisplayLabel(archetype: IndustryArchetype): string {
  const labels: Record<IndustryArchetype, string> = {
    real_estate: "Real estate / buildings",
    hospital: "Hospital / healthcare",
    retail_fnb: "Retail / F&B",
    it_software: "IT / Software",
    manufacturing_warehouse: "Manufacturing / warehouse",
    general: "General (inferred)",
  };
  return labels[archetype];
}
