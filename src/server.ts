import "dotenv/config";
import cors from "cors";
import express from "express";
import OpenAI from "openai";
import { AnalyzeCompanyBodySchema } from "./schemas/analyze-company.schema.js";
import { enrichCompanyInput } from "./services/enrichment.js";
import { simulateOrganization } from "./services/organization-simulator.service.js";

function resolveBaseURL(): string | undefined {
  const raw = process.env.OPENAI_BASE_URL?.trim();
  if (!raw) return undefined;
  try {
    new URL(raw);
    return raw;
  } catch {
    throw new Error(
      "OPENAI_BASE_URL is not a valid URL. Check you typed https:// correctly (avoid typos like hhttps://).",
    );
  }
}

const app = express();
app.use(cors());
app.use(express.json({ limit: "512kb" }));
app.use(express.static("public"));

app.post("/api/analyze", async (req, res) => {
  const parsed = AnalyzeCompanyBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    res.status(503).json({
      error: "Missing OPENAI_API_KEY. Create a .env file from .env.example.",
    });
    return;
  }

  try {
    const enriched = enrichCompanyInput(parsed.data);
    const baseURL = resolveBaseURL();
    const openai = new OpenAI({ apiKey: key, ...(baseURL ? { baseURL } : {}) });
    const result = await simulateOrganization(openai, enriched);
    res.json({ ok: true, enrichment: enriched, result });
  } catch (e) {
    if (e instanceof OpenAI.APIError) {
      let errBody = "";
      try {
        errBody =
          typeof e.error === "string"
            ? e.error
            : JSON.stringify(e.error, null, 0);
      } catch {
        errBody = "[unserializable]";
      }
      console.error(
        "[/api/analyze] OpenAI APIError",
        e.status,
        e.message,
        errBody,
      );
    } else {
      const msg = e instanceof Error ? (e.stack ?? e.message) : String(e);
      console.error("[/api/analyze]", msg);
    }
    const message = e instanceof Error ? e.message : String(e);
    const status = e instanceof OpenAI.APIError ? e.status : 500;
    res
      .status(
        typeof status === "number" && status >= 400 && status < 600
          ? status
          : 500,
      )
      .json({
        error: message,
      });
  }
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Sales map simulator http://localhost:${port}`);
});
