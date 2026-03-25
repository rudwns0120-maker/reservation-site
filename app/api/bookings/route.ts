import { createClient } from "@supabase/supabase-js";
import {
  BOOKING_BOARD_VISIBLE_STATUSES,
  BOOKING_CONFLICT_STATUSES,
  BOOKING_STATUS,
  getEffectiveBookingStatus,
  getSeoulNowInfo,
  safeCompleteFinishedApprovedBookings,
} from "@/lib/booking-status";
import {
  composeBookingEquipment,
  validateEquipmentSelection,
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

export async function GET(request: Request) {
  try {
    await safeCompleteFinishedApprovedBookings(supabaseAdmin);
    const seoulNow = getSeoulNowInfo();
    const siteConfig = await readSiteConfig();
    const facilityGroups = buildFacilityGroups(siteConfig);

    const { searchParams } = new URL(request.url);
    const date = normalizeDate(searchParams.get("date") || "");
    const category = String(searchParams.get("category") || "").trim();

    if (!date) {
      return Response.json(
        { success: false, message: "조회 날짜가 필요합니다." },
        { status: 400 }
      );
    }

    if (!category || !(category in facilityGroups)) {
      return Response.json(
        { success: false, message: "조회 카테고리를 확인해 주세요." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("bookings")
      .select("id, facility, company, start_time, end_time, status")
      .eq("booking_date", date)
      .order("start_time", { ascending: true });

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      bookings: (data || [])
        .map((item) => ({
          ...item,
          effectiveStatus: getEffectiveBookingStatus(
            item.status,
            date,
            item.end_time,
            seoulNow
          ),
        }))
        .filter(
          (item) => getFacilityByName(siteConfig, item.facility)?.category === category
        )
        .filter((item) =>
          BOOKING_BOARD_VISIBLE_STATUSES.includes(
            item.effectiveStatus as (typeof BOOKING_BOARD_VISIBLE_STATUSES)[number]
          )
        )
        .map((item) => ({
          id: item.id,
          facility: item.facility,
          company: item.company,
          startTime: item.start_time,
          endTime: item.end_time,
          status: item.effectiveStatus,
        })),
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "예약 현황 조회 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const siteConfig = await readSiteConfig();
    const facilityGroups = buildFacilityGroups(siteConfig);
    const body = await request.json();

    const profileId = String(body.profileId || "").trim();
    const company = String(body.company || "").trim();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();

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

    if (!profileId || !company || !name || !email) {
      return Response.json(
        { success: false, message: "사용자 정보가 올바르지 않습니다." },
        { status: 400 }
      );
    }

    if (!facility) {
      return Response.json(
        { success: false, message: "시설을 선택해 주세요." },
        { status: 400 }
      );
    }

    const facilityConfig = getFacilityByName(siteConfig, facility);
    if (!facilityConfig) {
      return Response.json(
        { success: false, message: "시설 정보를 확인해 주세요." },
        { status: 400 }
      );
    }
    const category = facilityConfig.category;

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

    if (isPastTimeToday(bookingDate, startTime)) {
      return Response.json(
        { success: false, message: "이미 지난 시간대는 예약할 수 없습니다." },
        { status: 400 }
      );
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
        equipmentMode: facilityConfig.equipmentMode,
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
      .filter((booking) => booking.facility === facility)
      .filter((booking) =>
        BOOKING_CONFLICT_STATUSES.includes(
          booking.status as (typeof BOOKING_CONFLICT_STATUSES)[number]
        )
      )
      .some((booking) => {
        const existingStart = timeToMinutes(booking.start_time);
        const existingEnd = timeToMinutes(booking.end_time);
        return newStart < existingEnd && existingStart < newEnd;
      });

    if (hasConflict) {
      return Response.json(
        { success: false, message: "이미 해당 시간에 예약이 존재합니다." },
        { status: 409 }
      );
    }

    const status = facilityGroups.회의공간.includes(facility)
      ? BOOKING_STATUS.approved
      : BOOKING_STATUS.pending;

    const { error: insertError } = await supabaseAdmin.from("bookings").insert([
      {
        profile_id: profileId,
        company,
        name,
        email,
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
        }),
        status,
      },
    ]);

    if (insertError) {
      return Response.json(
        { success: false, message: insertError.message },
        { status: 500 }
      );
    }

    if (status === BOOKING_STATUS.pending) {
      void sendPendingApprovalTelegramAlert(supabaseAdmin);
    }

    return Response.json({
      success: true,
      message:
        status === BOOKING_STATUS.approved
          ? "예약이 완료되었습니다."
          : "예약 신청이 완료되었습니다. 승인 여부를 확인해 주세요.",
      status,
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "예약 신청 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
