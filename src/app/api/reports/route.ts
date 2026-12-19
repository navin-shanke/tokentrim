import { NextRequest, NextResponse } from "next/server";
import {
  CreateReportSchema,
  checkPersistentReportRateLimit,
  createAndSaveReport,
  getTrustedAppOrigin,
  sendReportEmail,
} from "@/lib/reports";

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  if (!(await checkPersistentReportRateLimit(ip))) {
    return NextResponse.json(
      { error: "Too many report requests. Please wait an hour and try again." },
      { status: 429 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CreateReportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid email and valid workload lines." },
      { status: 400 }
    );
  }

  let saved: Awaited<ReturnType<typeof createAndSaveReport>>;
  try {
    saved = await createAndSaveReport(parsed.data);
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

  const emailResult = await sendReportEmail({
    to: record.email,
    reportUrl: publicUrl,
    annualSavings: record.report.annualSavings,
    monthlySavings: record.report.monthlySavings,
    alertOnly: record.alertOnly,
  });

  return NextResponse.json({
    id: record.id,
    publicPath,
    publicUrl,
    storage,
    emailSent: emailResult.sent,
    emailNote: emailResult.reason ?? null,
  });
}
