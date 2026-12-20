import { costChange } from "../../../lib/cost-engine";
import { readJsonBody } from "../../../lib/request-body";
import { NextRequest, NextResponse } from "next/server";
import {
  CreateReportSchema,
  reportQuotaStatus,
  createAndSaveReport,
  getTrustedAppOrigin,
  sendReportEmail,
} from "../../../lib/reports";

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const quota = await reportQuotaStatus(ip);
  if (quota === null) {
    return NextResponse.json(
      { error: "Report storage is temporarily unavailable. Please try again shortly." },
      { status: 503 }
    );
  }
  if (!quota) {
    return NextResponse.json(
      { error: "Too many report requests. Please wait an hour and try again." },
      { status: 429 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(req, 64 * 1024);
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: "Request too large." }, { status: 413 });
    }
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CreateReportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid email and valid workload lines." },
      { status: 400 }
    );
  }

  const retryKey = req.headers.get("Idempotency-Key");
  if (retryKey !== null && !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(retryKey)) {
    return NextResponse.json({ error: "Invalid save key." }, { status: 400 });
  }

  let saved: Awaited<ReturnType<typeof createAndSaveReport>>;
  try {
    saved = await createAndSaveReport(parsed.data, retryKey ?? undefined);
  } catch {
    return NextResponse.json(
      { error: "Report storage is temporarily unavailable. Please try again." },
      { status: 503 }
    );
  }

  const { record, storage } = saved;
  const origin = getTrustedAppOrigin();
  const publicPath = `/report/${record.id}`;
  const publicUrl = `${origin}${publicPath}`;

  const net = costChange(record.report.currentMonthlySpend, record.report.optimizedMonthlySpend);
  const emailResult = saved.replay
    ? { sent: false, reason: "Existing link restored. Check your inbox for the first attempt." }
    : await sendReportEmail({
      to: record.email,
      reportUrl: publicUrl,
      change: net,
      alertOnly: record.alertOnly,
    });

  return NextResponse.json({
    id: record.id,
    publicPath,
    publicUrl,
    storage,
    replay: Boolean(saved.replay),
    emailSent: emailResult.sent,
    emailNote: emailResult.reason ?? null,
  });
}
