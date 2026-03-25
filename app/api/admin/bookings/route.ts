import { createClient } from "@supabase/supabase-js";
import {
  BOOKING_CONFLICT_STATUSES,
  BOOKING_STATUS,
  getEffectiveBookingStatus,
  getSeoulNowInfo,
  safeCompleteFinishedApprovedBookings,
} from "@/lib/booking-status";
import {
  composeBookingEquipment,
  parseBookingEquipment,
  validateEquipmentSelection,
  type VisitorEntry,
} from "@/lib/booking-equipment";
import {
  getFacilityByName,
  getFacilityEquipmentDefinitionsByName,
} from "@/lib/site-config";
import { readSiteConfig } from "@/lib/site-config-store";
import { sendApprovedBookingMail } from "@/lib/booking-mail";
import {
  appendBookingMailHistory,
  getBookingMailHistoryMap,
  type BookingMailHistoryRow,
} from "@/lib/booking-mail-history-store";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
}

if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

type AdminBookingRow = {
  id: string;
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
  created_at: string;
  is_manual: boolean | null;
  manual_company: string | null;
  manual_name: string | null;
  manual_email: string | null;
  manual_phone: string | null;
  created_by_admin: string | null;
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

function normalizeEmail(value: string) {
  return String(value || "").trim().toLowerCase();
}

function normalizePhone(value: string) {
  return String(value || "").trim() || null;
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

const ADMIN_BOOKING_SELECT = [
  "id",
  "company",
  "name",
  "email",
  "facility",
  "category",
  "booking_date",
  "start_time",
  "end_time",
  "people_count",
  "purpose",
  "equipment",
  "status",
  "created_at",
  "is_manual",
  "manual_company",
  "manual_name",
  "manual_email",
  "manual_phone",
  "created_by_admin",
].join(", ");

function toAdminBookingResponse(
  booking: AdminBookingRow,
  seoulNow: ReturnType<typeof getSeoulNowInfo>,
  mailHistory: BookingMailHistoryRow[] = []
) {
  const parsedEquipment = parseBookingEquipment(booking.equipment);

  return {
    ...booking,
    equipment: parsedEquipment.actualEquipment,
    hasExternalVisitors: parsedEquipment.hasExternalVisitors,
    visitorRoster: parsedEquipment.visitorRoster,
    visitorRosterSubmitted: parsedEquipment.visitorRoster.length > 0,
    mailHistory,
    status: getEffectiveBookingStatus(
      booking.status,
      booking.booking_date,
      booking.end_time,
      seoulNow
    ),
  };
}

export async function GET() {
  try {
    await safeCompleteFinishedApprovedBookings(supabaseAdmin);
    const seoulNow = getSeoulNowInfo();

    const { data, error } = await supabaseAdmin
      .from("bookings")
      .select(ADMIN_BOOKING_SELECT)
      .order("booking_date", { ascending: false })
      .order("start_time", { ascending: false });

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    const bookings = (data ?? []) as unknown as AdminBookingRow[];
    const mailHistoryMap = await getBookingMailHistoryMap(
      bookings.map((booking) => booking.id)
    );

    return Response.json({
      success: true,
      bookings: bookings.map((booking) =>
        toAdminBookingResponse(
          booking,
          seoulNow,
          mailHistoryMap.get(booking.id) ?? []
        )
      ),
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "예약 목록 조회 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const siteConfig = await readSiteConfig();
    const body = await request.json();

    const company = String(body.company || "").trim();
    const name = String(body.name || "").trim();
    const email = normalizeEmail(body.email || "");
    const facility = String(body.facility || "").trim();
    const bookingDate = normalizeDate(body.booking_date || body.bookingDate || "");
    const startTime = String(body.start_time || body.startTime || "").trim();
    const endTime = String(body.end_time || body.endTime || "").trim();
    const peopleCount = Number(body.people_count || body.peopleCount || 0);
    const purpose = String(body.purpose || "").trim();
    const equipment = Array.isArray(body.equipment)
      ? body.equipment.map((item: unknown) => String(item).trim()).filter(Boolean)
      : [];
    const adminId = String(body.adminId || "").trim() || null;
    const manualCompany = String(body.manualCompany || company).trim();
    const manualName = String(body.manualName || name).trim();
    const manualEmail = normalizeEmail(body.manualEmail || email);
    const manualPhone = normalizePhone(body.manualPhone || "");
    const hasExternalVisitors = Boolean(body.hasExternalVisitors);
    const visitorRoster = sanitizeVisitorRoster(body.visitorRoster);

    if (!company) {
      return Response.json(
        { success: false, message: "업체명을 선택하거나 입력해 주세요." },
        { status: 400 }
      );
    }

    if (!name) {
      return Response.json(
        { success: false, message: "예약자명을 입력해 주세요." },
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
        { success: false, message: "이용일자를 선택해 주세요." },
        { status: 400 }
      );
    }

    if (!startTime || !endTime) {
      return Response.json(
        { success: false, message: "이용 시간을 확인해 주세요." },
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

    const { data: holidayRows, error: holidayError } = await supabaseAdmin
      .from("holidays")
      .select("id, name")
      .eq("holiday_date", bookingDate)
      .limit(1);

    if (holidayError) {
      return Response.json(
        { success: false, message: `공휴일 확인 오류: ${holidayError.message}` },
        { status: 500 }
      );
    }

    if (holidayRows && holidayRows.length > 0) {
      return Response.json(
        {
          success: false,
          message: `해당 날짜는 공휴일(${holidayRows[0].name})이므로 예약할 수 없습니다.`,
        },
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

    const hasIncompleteVisitorEntry = visitorRoster.some(
      (entry) => Boolean(entry.name) !== Boolean(entry.phone)
    );

    if (hasIncompleteVisitorEntry) {
      return Response.json(
        {
          success: false,
          message: "출입 명단은 성함과 전화번호를 모두 입력해 주세요.",
        },
        { status: 400 }
      );
    }

    const filledVisitorRoster = visitorRoster.filter(
      (entry) => entry.name && entry.phone
    );

    const hasInvalidVisitorPhone = filledVisitorRoster.some(
      (entry) => !/^010-\d{4}-\d{4}$/.test(entry.phone)
    );

    if (hasInvalidVisitorPhone) {
      return Response.json(
        {
          success: false,
          message: "출입 명단 전화번호는 010-1234-5678 형식으로 입력해 주세요.",
        },
        { status: 400 }
      );
    }

    const { data: existingBookings, error: existingError } = await supabaseAdmin
      .from("bookings")
      .select("id, facility, start_time, end_time, status")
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

    const { data, error } = await supabaseAdmin
      .from("bookings")
      .insert([
        {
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
            visitorRoster: filledVisitorRoster,
          }),
          status: BOOKING_STATUS.approved,
          is_manual: true,
          manual_company: manualCompany,
          manual_name: manualName,
          manual_email: manualEmail || null,
          manual_phone: manualPhone,
          created_by_admin: adminId,
        },
      ])
      .select(ADMIN_BOOKING_SELECT)
      .single();

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    let message = "수기 예약이 승인 상태로 등록되었습니다.";

    try {
      const booking = data as unknown as AdminBookingRow;
      const parsedEquipment = parseBookingEquipment(booking.equipment);
      const mailResult = await sendApprovedBookingMail({
        email: manualEmail || email || null,
        name: manualName || name,
        company: manualCompany || company,
        facility,
        bookingDate,
        startTime,
        endTime,
        hasExternalVisitors: parsedEquipment.hasExternalVisitors,
        visitorRosterSubmitted: parsedEquipment.visitorRoster.length > 0,
      });

      if (mailResult.sent) {
        await appendBookingMailHistory({
          bookingId: booking.id,
          type: "approved",
          recipient: manualEmail || email,
          sender: "system",
        });
      }

      message = `${message} ${mailResult.message}`.trim();
    } catch (mailError) {
      console.error("MANUAL BOOKING MAIL ERROR:", mailError);
      message = `${message} 메일 발송에는 실패했습니다.`.trim();
    }

    return Response.json({
      success: true,
      message,
      booking: toAdminBookingResponse(
        data as unknown as AdminBookingRow,
        getSeoulNowInfo()
      ),
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "수기 예약 등록 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
