/**
 * Gateway / model đôi khi trả JSON kèm markdown hoặc prefix — SDK `parse()` gọi JSON.parse thẳng → SyntaxError.
 * Thử nhiều ứng viên: toàn chuỗi, khối ```json ... ```, cắt từ { đầu đến } cuối.
 */
export function parseJsonFromModelContent(raw: string): unknown {
  const trimmed = raw.trim().replace(/^\uFEFF/, "");
  if (!trimmed) throw new SyntaxError("Model trả nội dung rỗng");

  const unfenced = (() => {
    const m = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
    return m ? m[1].trim() : trimmed;
  })();

  const candidates: string[] = [];
  candidates.push(unfenced);
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start !== -1 && end > start) candidates.push(unfenced.slice(start, end + 1));

  const uniq = [...new Set(candidates)];
  for (const c of uniq) {
    try {
      return JSON.parse(c);
    } catch {
      /* thử ứng viên khác */
    }
  }

  throw new SyntaxError(`Không parse được JSON từ model. Xem trước: ${raw.slice(0, 200)}`);
}
