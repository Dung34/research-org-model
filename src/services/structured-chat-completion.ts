import type OpenAI from "openai";
import type { ChatCompletionMessage } from "openai/resources/chat/completions";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { zodResponseFormat } from "openai/helpers/zod";
import type { z } from "zod";
import { parseJsonFromModelContent } from "../utils/parse-model-json.js";

type MessageWithParsed<T> = ChatCompletionMessage & { parsed?: T | null };

/** Một số gateway trả `content` là mảng content-parts thay vì chuỗi. */
function normalizeAssistantContentString(msg: ChatCompletionMessage | undefined): string {
  if (!msg) return "";
  const raw = msg.content as unknown;
  if (typeof raw === "string") return raw.trim();
  if (Array.isArray(raw)) {
    const parts: string[] = [];
    for (const part of raw) {
      if (!part || typeof part !== "object") continue;
      const p = part as Record<string, unknown>;
      if (p.type === "text" && typeof p.text === "string") parts.push(p.text);
      else if (typeof p.text === "string") parts.push(p.text);
    }
    return parts.join("").trim();
  }
  if (raw != null) return String(raw).trim();
  return "";
}

/** Một số proxy đặt JSON vào tool_calls[].function.arguments khi content rỗng. */
function extractJsonFromToolCalls(msg: ChatCompletionMessage | undefined): string {
  const calls = msg?.tool_calls;
  if (!Array.isArray(calls) || calls.length === 0) return "";
  for (const tc of calls) {
    if (tc.type !== "function") continue;
    const args = (tc.function?.arguments ?? "").trim();
    if (args.startsWith("{") || args.startsWith("[")) return args;
  }
  return "";
}

/**
 * Gọi Chat Completions + json_schema (Zod).
 * Dùng `beta.chat.completions.parse` để lấy `message.parsed` khi SDK hỗ trợ;
 * fallback: chuỗi content (kể cả dạng mảng parts) hoặc tool_call.arguments.
 */
export async function chatCompletionStructured<T extends z.ZodTypeAny>(
  client: OpenAI,
  options: {
    model: string;
    messages: ChatCompletionMessageParam[];
    schema: T;
    schemaName: string;
  },
): Promise<z.infer<T>> {
  const { model, messages, schema, schemaName } = options;
  const response_format = zodResponseFormat(schema, schemaName);

  const completion = await client.beta.chat.completions.parse({
    model,
    messages,
    response_format,
  });

  const choice = completion.choices[0];
  const msg = choice?.message;

  if (msg?.refusal) throw new Error(String(msg.refusal));

  const withParsed = msg as MessageWithParsed<z.infer<T>> | undefined;
  if (withParsed?.parsed != null) {
    return schema.parse(withParsed.parsed);
  }

  const fromText =
    normalizeAssistantContentString(msg) || extractJsonFromToolCalls(msg);

  if (!fromText) {
    const fr = choice?.finish_reason ?? "unknown";
    const id = completion.id ? ` completion_id=${completion.id}` : "";
    throw new Error(
      `Model không trả nội dung JSON (finish_reason=${fr})${id}. ` +
        `Kiểm tra OPENAI_BASE_URL/model có hỗ trợ response_format json_schema; thử model gpt-4o-mini hoặc gpt-4o.`,
    );
  }

  const data = parseJsonFromModelContent(fromText);
  return schema.parse(data);
}
