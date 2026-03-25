import { createClient } from "@supabase/supabase-js";
import {
  sendTelegramTestAlert,
  sendUpcomingProductionTelegramReminders,
} from "@/lib/telegram-notification";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const cronSecret = process.env.CRON_SECRET;

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
}

if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

function isAuthorized(request: Request) {
  if (!cronSecret) {
    return true;
  }

  const bearerToken = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
    .trim();
  const querySecret = new URL(request.url).searchParams.get("secret");

  return bearerToken === cronSecret || querySecret === cronSecret;
}

async function runTelegramReminderJob(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json(
      { success: false, message: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const url = new URL(request.url);
    const isTestRequest =
      url.searchParams.get("test") === "1" ||
      url.searchParams.get("test") === "true";

    if (isTestRequest) {
      const result = await sendTelegramTestAlert(supabaseAdmin);

      return Response.json({
        success: true,
        ...result,
        message: result.message || "텔레그램 테스트 메시지를 발송했습니다.",
      });
    }

    const result = await sendUpcomingProductionTelegramReminders(supabaseAdmin);

    return Response.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("TELEGRAM REMINDER ERROR:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "텔레그램 리마인드 알림 처리 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return runTelegramReminderJob(request);
}

export async function POST(request: Request) {
  return runTelegramReminderJob(request);
}
