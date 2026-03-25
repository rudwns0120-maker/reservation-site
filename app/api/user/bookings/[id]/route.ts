import { createClient } from "@supabase/supabase-js";
import {
  BOOKING_CONFLICT_STATUSES,
  BOOKING_STATUS,
  getEffectiveBookingStatus,
  getSeoulNowInfo,
  hasBookingEnded,
  safeCompleteFinishedApprovedBookings,
} from "@/lib/booking-status";
import {
  composeBookingEquipment,
  parseBookingEquipment,
  validateEquipmentSelection,
  type VisitorEntry,
} from "@/lib/booking-equipment";
import {
  buildFacilityGroups,
  getFacilityByName,
  getFacilityEquipmentDefinitionsByName,
} from "@/lib/site-config";
import { readSiteConfig } from "@/lib/site-config-store";
import { sendPendingApprovalTelegramAlert } from "@/lib/telegram-notification";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
}

if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

const START_HOURS = [
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
];

const END_HOURS = [
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
];

type RouteContext = {
  params: Promise<{ id: string }>;
};

type BookingRow = {
  id: string;
  profile_id: string;
  company: string;
  name: string;
  email: string;
  facility: string;
  category: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  people_count: number;
  purpose: string;
  equipment: string[] | null;
  status: string;
};

function timeToMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function normalizeDate(dateStr: string) {
  return String(dateStr || "").trim();
}

function dateStringToUtc(dateStr: string) {
  const [year, month, day] = dateStr.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function diffDaysFromToday(dateStr: string) {
  const seoulNow = getSeoulNowInfo();
  return Math.floor(
    (dateStringToUtc(dateStr) - dateStringToUtc(seoulNow.date)) /
      (1000 * 60 * 60 * 24)
  );
}

function isWeekend(dateStr: string) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
}

function isPastTimeToday(dateStr: string, startTime: string) {
  const seoulNow = getSeoulNowInfo();
  if (dateStr !== seoulNow.date) return false;
  return timeToMinutes(startTime) <= seoulNow.minutes;
}

function hasBookingStarted(
  bookingDate: string,
  startTime: string,
  now = getSeoulNowInfo()
) {
  if (bookingDate < now.date) {
    return true;
  }

  if (bookingDate > now.date) {
    return false;
  }

  return timeToMinutes(startTime) <= now.minutes;
}

function normalizeVisitorPhone(value: string) {
  const digits = String(value || "")
    .replace(/[^0-9]/g, "")
    .slice(0, 11);

  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

function sanitizeVisitorRoster(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((entry) => {
    const row = entry as Partial<VisitorEntry>;

    return {
      name: String(row?.name || "").trim(),
      phone: normalizeVisitorPhone(row?.phone || ""),
    };
  });
}

async function getOwnedBooking(id: string, profileId: string) {
  const { data, error } = await supabaseAdmin
    .from("bookings")
    .select(
      "id, profile_id, company, name, email, facility, category, booking_date, start_time, end_time, people_count, purpose, equipment, status"
    )
    .eq("id", id)
    .eq("profile_id", profileId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return (data ?? null) as BookingRow | null;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await safeCompleteFinishedApprovedBookings(supabaseAdmin);
    const seoulNow = getSeoulNowInfo();
    const siteConfig = await readSiteConfig();
    const facilityGroups = buildFacilityGroups(siteConfig);

    const { id } = await context.params;
    const body = await request.json();
    const action = String(body.action || "").trim();
    const profileId = String(body.profileId || "").trim();

    if (!id || !profileId) {
      return Response.json(
        { success: false, message: "예약 정보가 올바르지 않습니다." },
        { status: 400 }
      );
    }

    const booking = await getOwnedBooking(id, profileId);

    if (!booking) {
      return Response.json(
        { success: false, message: "예약 정보를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const effectiveStatus = getEffectiveBookingStatus(
      booking.status,
      booking.booking_date,
      booking.end_time,
      seoulNow
    );
    const parsedBookingEquipment = parseBookingEquipment(booking.equipment);

    const isEnded = hasBookingEnded(
      booking.booking_date,
      booking.end_time,
      seoulNow
    );
    const isStarted = hasBookingStarted(
      booking.booking_date,
      booking.start_time,
      seoulNow
    );

    if (
      ![BOOKING_STATUS.pending, BOOKING_STATUS.approved].includes(
        effectiveStatus as (typeof BOOKING_CONFLICT_STATUSES)[number]
      ) ||
      isEnded
    ) {
      return Response.json(
        {
          success: false,
          message: "승인대기 또는 승인 상태의 종료 전 예약만 처리할 수 있습니다.",
        },
        { status: 400 }
      );
    }

    if (action === "cancel") {
      const { error } = await supabaseAdmin
        .from("bookings")
        .update({ status: BOOKING_STATUS.canceled })
        .eq("id", id)
        .eq("profile_id", profileId);

      if (error) {
        return Response.json(
          { success: false, message: error.message },
          { status: 500 }
        );
      }

      return Response.json({
        success: true,
        message: "예약이 취소되었습니다.",
      });
    }

    if (action === "visitorRoster") {
      if (!parsedBookingEquipment.hasExternalVisitors) {
        return Response.json(
          {
            success: false,
            message:
              "외부 출입 인원이 있는 예약에서만 명단을 제출할 수 있습니다.",
          },
          { status: 400 }
        );
      }

      const visitorRoster = sanitizeVisitorRoster(body.visitorRoster);
      const hasIncompleteEntry = visitorRoster.some(
        (entry) => Boolean(entry.name) !== Boolean(entry.phone)
      );

      if (hasIncompleteEntry) {
        return Response.json(
          {
            success: false,
            message: "제출할 명단의 성함과 연락처를 모두 입력해 주세요.",
          },
          { status: 400 }
        );
      }

      const filledVisitorRoster = visitorRoster.filter(
        (entry) => entry.name && entry.phone
      );

      if (filledVisitorRoster.length === 0) {
        return Response.json(
          {
            success: false,
            message: "출입 명단을 1명 이상 입력해 주세요.",
          },
          { status: 400 }
        );
      }

      const hasInvalidPhone = filledVisitorRoster.some(
        (entry) => !/^\d{3}-\d{4}-\d{4}$/.test(entry.phone)
      );

      if (hasInvalidPhone) {
        return Response.json(
          {
            success: false,
            message: "연락처 형식은 010-0000-0000으로 입력해 주세요.",
          },
          { status: 400 }
        );
      }

      const { error } = await supabaseAdmin
        .from("bookings")
        .update({
          equipment: composeBookingEquipment({
            actualEquipment: parsedBookingEquipment.actualEquipment,
            hasExternalVisitors: true,
            visitorRoster: filledVisitorRoster,
            sentVisitorReminderDates:
              parsedBookingEquipment.sentVisitorReminderDates,
            sentTelegramReminderKeys:
              parsedBookingEquipment.sentTelegramReminderKeys,
          }),
        })
        .eq("id", id)
        .eq("profile_id", profileId);

      if (error) {
        return Response.json(
          { success: false, message: error.message },
          { status: 500 }
        );
      }

      return Response.json({
        success: true,
        message: "출입 명단이 제출되었습니다.",
      });
    }

    if (action !== "update") {
      return Response.json(
        { success: false, message: "처리 요청이 올바르지 않습니다." },
        { status: 400 }
      );
    }

    const facility = String(body.facility || "").trim();
    const bookingDate = normalizeDate(body.date || "");
    const startTime = String(body.startTime || "").trim();
    const endTime = String(body.endTime || "").trim();
    const peopleCount = Number(body.peopleCount || 0);
    const purpose = String(body.purpose || "").trim();
    const equipment = Array.isArray(body.equipment)
      ? body.equipment.map((item: unknown) => String(item).trim()).filter(Boolean)
      : [];
    const hasExternalVisitors = Boolean(body.hasExternalVisitors);

    if (!facility) {
      return Response.json(
        { success: false, message: "시설을 선택해 주세요." },
        { status: 400 }
      );
    }

    const facilityConfig = getFacilityByName(siteConfig, facility);
    const category = facilityConfig?.category;
    if (!category) {
      return Response.json(
        { success: false, message: "시설 정보를 확인해 주세요." },
        { status: 400 }
      );
    }

    if (!bookingDate) {
      return Response.json(
        { success: false, message: "예약 날짜를 선택해 주세요." },
        { status: 400 }
      );
    }

    const diff = diffDaysFromToday(bookingDate);
    if (diff < 0) {
      return Response.json(
        { success: false, message: "이미 지난 날짜는 예약할 수 없습니다." },
        { status: 400 }
      );
    }

    if (diff > 30) {
      return Response.json(
        { success: false, message: "예약은 오늘 기준 30일 이내만 가능합니다." },
        { status: 400 }
      );
    }

    if (isWeekend(bookingDate)) {
      return Response.json(
        { success: false, message: "주말은 예약할 수 없습니다." },
        { status: 400 }
      );
    }

    const isKeepingStartedApprovedStartTime =
      effectiveStatus === BOOKING_STATUS.approved &&
      isStarted &&
      booking.booking_date === bookingDate &&
      booking.start_time === startTime;

    if (
      isPastTimeToday(bookingDate, startTime) &&
      !isKeepingStartedApprovedStartTime
    ) {
      return Response.json(
        { success: false, message: "이미 지난 시간대는 예약할 수 없습니다." },
        { status: 400 }
      );
    }

    if (effectiveStatus === BOOKING_STATUS.approved && isStarted) {
      const hasRestrictedFieldChange =
        booking.booking_date !== bookingDate ||
        booking.start_time !== startTime ||
        booking.facility !== facility ||
        booking.people_count !== peopleCount ||
        booking.purpose !== purpose ||
        JSON.stringify(parsedBookingEquipment.actualEquipment) !==
          JSON.stringify(equipment) ||
        parsedBookingEquipment.hasExternalVisitors !== hasExternalVisitors;

      if (hasRestrictedFieldChange) {
        return Response.json(
          {
            success: false,
            message:
              "이용이 시작된 승인 예약은 종료 시간만 수정할 수 있습니다.",
          },
          { status: 400 }
        );
      }
    }

    const { data: holidayRows, error: holidayError } = await supabaseAdmin
      .from("holidays")
      .select("id, name")
      .eq("holiday_date", bookingDate)
      .limit(1);

    if (holidayError) {
      return Response.json(
        { success: false, message: `휴관일 확인 오류: ${holidayError.message}` },
        { status: 500 }
      );
    }

    if (holidayRows && holidayRows.length > 0) {
      return Response.json(
        {
          success: false,
          message: `해당 날짜는 휴관일(${holidayRows[0].name})이므로 예약할 수 없습니다.`,
        },
        { status: 400 }
      );
    }

    if (!START_HOURS.includes(startTime) || !END_HOURS.includes(endTime)) {
      return Response.json(
        { success: false, message: "예약 시간을 확인해 주세요." },
        { status: 400 }
      );
    }

    if (timeToMinutes(startTime) >= timeToMinutes(endTime)) {
      return Response.json(
        { success: false, message: "종료 시간은 시작 시간보다 뒤여야 합니다." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(peopleCount) || peopleCount < 1) {
      return Response.json(
        { success: false, message: "인원수를 확인해 주세요." },
        { status: 400 }
      );
    }

    if (!purpose) {
      return Response.json(
        { success: false, message: "이용목적을 입력해 주세요." },
        { status: 400 }
      );
    }

    const equipmentValidationMessage = validateEquipmentSelection(
      facility,
      equipment,
      {
        equipmentMode: facilityConfig?.equipmentMode ?? "none",
        equipmentDefinitions: getFacilityEquipmentDefinitionsByName(
          siteConfig,
          facility
        ),
      }
    );

    if (equipmentValidationMessage) {
      return Response.json(
        { success: false, message: equipmentValidationMessage },
        { status: 400 }
      );
    }

    const { data: existingBookings, error: existingError } = await supabaseAdmin
      .from("bookings")
      .select("id, facility, status, start_time, end_time")
      .eq("booking_date", bookingDate)
      .order("start_time", { ascending: true });

    if (existingError) {
      return Response.json(
        { success: false, message: existingError.message },
        { status: 500 }
      );
    }

    const newStart = timeToMinutes(startTime);
    const newEnd = timeToMinutes(endTime);

    const hasConflict = (existingBookings || [])
      .filter((existingBooking) => existingBooking.id !== id)
      .filter((existingBooking) => existingBooking.facility === facility)
      .filter((existingBooking) =>
        BOOKING_CONFLICT_STATUSES.includes(
          existingBooking.status as (typeof BOOKING_CONFLICT_STATUSES)[number]
        )
      )
      .some((existingBooking) => {
        const existingStart = timeToMinutes(existingBooking.start_time);
        const existingEnd = timeToMinutes(existingBooking.end_time);
        return newStart < existingEnd && existingStart < newEnd;
      });

    if (hasConflict) {
      return Response.json(
        { success: false, message: "이미 해당 시간에 예약이 존재합니다." },
        { status: 409 }
      );
    }

    const scheduleChanged =
      booking.booking_date !== bookingDate ||
      booking.start_time !== startTime ||
      booking.end_time !== endTime ||
      booking.facility !== facility;

    const nextStatus = scheduleChanged
      ? facilityGroups["회의공간"].includes(facility)
        ? BOOKING_STATUS.approved
        : BOOKING_STATUS.pending
      : booking.status;

    const { error: updateError } = await supabaseAdmin
      .from("bookings")
      .update({
        facility,
        category,
        booking_date: bookingDate,
        start_time: startTime,
        end_time: endTime,
        people_count: peopleCount,
        purpose,
        equipment: composeBookingEquipment({
          actualEquipment: equipment,
          hasExternalVisitors,
          visitorRoster: hasExternalVisitors
            ? parsedBookingEquipment.visitorRoster
            : [],
          sentVisitorReminderDates:
            parsedBookingEquipment.sentVisitorReminderDates,
          sentTelegramReminderKeys:
            parsedBookingEquipment.sentTelegramReminderKeys,
        }),
        status: nextStatus,
      })
      .eq("id", id)
      .eq("profile_id", profileId);

    if (updateError) {
      return Response.json(
        { success: false, message: updateError.message },
        { status: 500 }
      );
    }

    if (booking.status !== BOOKING_STATUS.pending && nextStatus === BOOKING_STATUS.pending) {
      void sendPendingApprovalTelegramAlert(supabaseAdmin);
    }

    return Response.json({
      success: true,
      message: "예약이 수정되었습니다.",
      status: nextStatus,
    });
  } catch (error) {
    console.error("USER BOOKING PATCH ERROR:", error);
    return Response.json(
      { success: false, message: "예약 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
