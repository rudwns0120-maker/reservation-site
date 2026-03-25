import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BOOKING_STATUS,
  safeCompleteFinishedApprovedBookings,
} from "@/lib/booking-status";
import {
  composeBookingEquipment,
  EXTERNAL_EQUIP,
  formatEquipmentSummary,
  parseBookingEquipment,
  type ParsedBookingEquipment,
} from "@/lib/booking-equipment";

type TelegramSendResult = {
  sent: boolean;
  skipped: boolean;
  message: string;
};

type UpcomingTelegramBookingRow = {
  id: string;
  company: string;
  manual_company: string | null;
  facility: string;
  category: string;
  booking_date: string;
  start_time: string;
  equipment: string[] | null;
};

type SendWindowCheck = {
  allowed: boolean;
  message: string;
  date: string;
  minutes: number;
};

function timeToMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function getSeoulClock() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const map = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );

  const date = `${map.year}-${map.month}-${map.day}`;
  const hour = Number(map.hour);
  const minute = Number(map.minute);
  const minutes = hour * 60 + minute;
  const [year, month, day] = date.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  return {
    date,
    hour,
    minute,
    minutes,
    dayOfWeek,
  };
}

function getTelegramConfig() {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

  return {
    botToken,
    chatId,
  };
}

async function checkTelegramSendWindow(
  supabaseAdmin: SupabaseClient,
  options?: { allowTenMinuteEarlyStart?: boolean }
) {
  const now = getSeoulClock();
  const minStartMinutes = options?.allowTenMinuteEarlyStart
    ? 8 * 60 + 50
    : 9 * 60;

  if (now.dayOfWeek === 0 || now.dayOfWeek === 6) {
    return {
      allowed: false,
      message: "주말에는 텔레그램 알림을 발송하지 않습니다.",
      date: now.date,
      minutes: now.minutes,
    } satisfies SendWindowCheck;
  }

  if (now.minutes < minStartMinutes || now.hour >= 18) {
    return {
      allowed: false,
      message: "업무 시간 외에는 텔레그램 알림을 발송하지 않습니다.",
      date: now.date,
      minutes: now.minutes,
    } satisfies SendWindowCheck;
  }

  const { data, error } = await supabaseAdmin
    .from("holidays")
    .select("id")
    .eq("holiday_date", now.date)
    .limit(1);

  if (error) {
    throw error;
  }

  if ((data ?? []).length > 0) {
    return {
      allowed: false,
      message: "공휴일에는 텔레그램 알림을 발송하지 않습니다.",
      date: now.date,
      minutes: now.minutes,
    } satisfies SendWindowCheck;
  }

  return {
    allowed: true,
    message: "텔레그램 알림 발송 가능 시간입니다.",
    date: now.date,
    minutes: now.minutes,
  } satisfies SendWindowCheck;
}

async function sendTelegramTextMessage(
  text: string,
  supabaseAdmin: SupabaseClient,
  precheckedWindow?: SendWindowCheck
) {
  const { botToken, chatId } = getTelegramConfig();

  if (!botToken || !chatId) {
    return {
      sent: false,
      skipped: true,
      message: "텔레그램 설정이 없어 알림을 발송하지 않았습니다.",
    } satisfies TelegramSendResult;
  }

  const sendWindow =
    precheckedWindow ?? (await checkTelegramSendWindow(supabaseAdmin));

  if (!sendWindow.allowed) {
    return {
      sent: false,
      skipped: true,
      message: sendWindow.message,
    } satisfies TelegramSendResult;
  }

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
      cache: "no-store",
    }
  );

  const result = await response.json().catch(() => null);

  if (!response.ok || !result?.ok) {
    throw new Error(
      result?.description || "텔레그램 메시지 발송에 실패했습니다."
    );
  }

  return {
    sent: true,
    skipped: false,
    message: "텔레그램 알림을 발송했습니다.",
  } satisfies TelegramSendResult;
}

function buildEquipmentSection(parsedEquipment: ParsedBookingEquipment) {
  if (parsedEquipment.actualEquipment.length === 0) {
    return "";
  }

  const hasExternalEquipment = parsedEquipment.actualEquipment.includes(
    EXTERNAL_EQUIP
  );
  const equipmentSummary = formatEquipmentSummary(parsedEquipment.actualEquipment);
  const equipmentList =
    equipmentSummary && equipmentSummary !== "-"
      ? `\n${equipmentSummary
          .split(", ")
          .map((item) => `- ${item}`)
          .join("\n")}`
      : "없음";

  return [
    "--------------------------",
    `🔌 외부장비 반입: ${hasExternalEquipment ? "있음" : "없음"}`,
    "",
    `📦 시설 내 이용 장비: ${equipmentList}`,
  ].join("\n");
}

function buildUpcomingReminderMessage(booking: UpcomingTelegramBookingRow) {
  const company = booking.manual_company ?? booking.company;
  const parsedEquipment = parseBookingEquipment(booking.equipment);
  const equipmentSection = buildEquipmentSection(parsedEquipment);

  return [
    "⏰ [시설 이용 예정 알림]",
    "",
    `📍 시설: ${booking.facility}`,
    `🏢 업체: ${company}`,
    `🕒 시간: ${booking.start_time} 시작`,
    ...(equipmentSection ? [equipmentSection] : []),
  ].join("\n");
}

export async function sendPendingApprovalTelegramAlert(
  supabaseAdmin: SupabaseClient
) {
  try {
    const { count, error } = await supabaseAdmin
      .from("bookings")
      .select("*", { count: "exact", head: true })
      .eq("status", BOOKING_STATUS.pending);

    if (error) {
      throw error;
    }

    if (!count || count < 1) {
      return {
        sent: false,
        skipped: true,
        message: "승인대기 예약이 없어 텔레그램 알림을 발송하지 않았습니다.",
      } satisfies TelegramSendResult;
    }

    const message = `🔔 [센터 예약 알림]\n\n시설 이용 예약 [${count}건] 승인 대기 중.\n예약관리 시트를 확인해 주세요.`;

    return await sendTelegramTextMessage(message, supabaseAdmin);
  } catch (error) {
    console.error("PENDING TELEGRAM ALERT ERROR:", error);
    return {
      sent: false,
      skipped: true,
      message: "승인대기 텔레그램 알림 발송에 실패했습니다.",
    } satisfies TelegramSendResult;
  }
}

export async function sendTelegramTestAlert(supabaseAdmin: SupabaseClient) {
  const now = getSeoulClock();

  return sendTelegramTextMessage(
    [
      "🧪 [센터 예약 알림 테스트]",
      "",
      "텔레그램 알림 테스트 메시지입니다.",
      `📅 일시: ${now.date} ${String(now.hour).padStart(2, "0")}:${String(
        now.minute
      ).padStart(2, "0")}`,
      "정상적으로 수신되면 설정이 완료된 것입니다.",
    ].join("\n"),
    supabaseAdmin,
    {
      allowed: true,
      message: "테스트 발송",
      date: now.date,
      minutes: now.minutes,
    }
  );
}

export async function sendUpcomingProductionTelegramReminders(
  supabaseAdmin: SupabaseClient
) {
  await safeCompleteFinishedApprovedBookings(supabaseAdmin);

  const sendWindow = await checkTelegramSendWindow(supabaseAdmin, {
    allowTenMinuteEarlyStart: true,
  });

  if (!sendWindow.allowed) {
    return {
      date: sendWindow.date,
      sentCount: 0,
      skippedCount: 0,
      message: sendWindow.message,
    };
  }

  const { data, error } = await supabaseAdmin
    .from("bookings")
    .select(
      "id, company, manual_company, facility, category, booking_date, start_time, equipment, status"
    )
    .eq("status", BOOKING_STATUS.approved)
    .eq("booking_date", sendWindow.date);

  if (error) {
    throw error;
  }

  let sentCount = 0;
  let skippedCount = 0;

  for (const booking of (data ?? []) as UpcomingTelegramBookingRow[]) {
    if (booking.category === "회의공간") {
      continue;
    }

    const startMinutes = timeToMinutes(booking.start_time);
    const minutesUntilStart = startMinutes - sendWindow.minutes;
    const reminderKey = `${booking.booking_date}T${booking.start_time}:10m`;
    const parsedEquipment = parseBookingEquipment(booking.equipment);

    if (minutesUntilStart < 0 || minutesUntilStart > 10) {
      continue;
    }

    if (parsedEquipment.sentTelegramReminderKeys.includes(reminderKey)) {
      skippedCount += 1;
      continue;
    }

    const telegramResult = await sendTelegramTextMessage(
      buildUpcomingReminderMessage(booking),
      supabaseAdmin,
      sendWindow
    );

    if (!telegramResult.sent) {
      skippedCount += 1;
      continue;
    }

    const { error: updateError } = await supabaseAdmin
      .from("bookings")
      .update({
        equipment: composeBookingEquipment({
          actualEquipment: parsedEquipment.actualEquipment,
          hasExternalVisitors: parsedEquipment.hasExternalVisitors,
          visitorRoster: parsedEquipment.visitorRoster,
          sentVisitorReminderDates: parsedEquipment.sentVisitorReminderDates,
          sentTelegramReminderKeys: [
            ...parsedEquipment.sentTelegramReminderKeys,
            reminderKey,
          ],
        }),
      })
      .eq("id", booking.id);

    if (updateError) {
      throw updateError;
    }

    sentCount += 1;
  }

  return {
    date: sendWindow.date,
    sentCount,
    skippedCount,
    message: "제작지원시설 이용 예정 텔레그램 알림 처리가 완료되었습니다.",
  };
}
