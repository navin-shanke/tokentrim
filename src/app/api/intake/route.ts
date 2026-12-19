import { NextRequest, NextResponse } from "next/server";
import {
  INTAKE_SYSTEM_PROMPT,
  MAX_INTAKE_CHARS,
  buildIntakeUserPrompt,
  checkPersistentIntakeQuota,
  parseAndValidateIntakeJson,
} from "@/lib/intake";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const INTAKE_TIMEOUT_MS = 10_000;

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { fallback: true, error: "Invalid request body. Switched to Manual Ledger." },
      { status: 400 }
    );
  }

  const description =
    typeof (body as { description?: unknown })?.description === "string"
      ? (body as { description: string }).description.trim()
      : "";

  if (!description) {
    return NextResponse.json(
      { fallback: true, error: "Please enter a workload description." },
      { status: 400 }
    );
  }

  if (description.length > MAX_INTAKE_CHARS) {
    return NextResponse.json(
      {
        fallback: true,
        error: `Description exceeds ${MAX_INTAKE_CHARS} characters. Please shorten it or use the Manual Ledger.`,
      },
      { status: 400 }
    );
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const quota = await checkPersistentIntakeQuota(ip);
  if (!quota.allowed) {
    if (quota.reason === "quota_unavailable") {
      return NextResponse.json(
        {
          fallback: true,
          error:
            "AI intake quota service is temporarily unavailable. Use Manual Review below.",
        },
        { status: 503 }
      );
    }
    const message =
      quota.reason === "daily_cap"
        ? "Daily AI intake cap reached for today. Manual Review is ready to use."
        : "Rate limit reached (10 parses/hour per IP). Use Manual Review below.";
    return NextResponse.json(
      { fallback: true, error: message },
      { status: 429 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        fallback: true,
        error:
          "AI intake is currently turned off (no GEMINI_API_KEY configured). Use the Manual Ledger below.",
      },
      { status: 503 }
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), INTAKE_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: INTAKE_SYSTEM_PROMPT }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: buildIntakeUserPrompt(description) }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
            maxOutputTokens: 1024,
          },
        }),
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        {
          fallback: true,
          error: `AI provider returned ${response.status}. Switched to Manual Ledger.`,
        },
        { status: 502 }
      );
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const validated = parseAndValidateIntakeJson(rawText);

    if (!validated.ok) {
      return NextResponse.json(
        {
          fallback: true,
          error: `${validated.error} Switched to Manual Ledger.`,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      fallback: false,
      lines: validated.lines,
    });
  } catch {
    return NextResponse.json(
      {
        fallback: true,
        error: "AI intake timed out or failed. Switched to Manual Ledger.",
      },
      { status: 504 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
