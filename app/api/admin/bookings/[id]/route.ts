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
import {
  sendApprovedBookingMail,
  sendRejectedBookingMail,
  sendVisitorRosterRequestMail,
} from "@/lib/booking-mail";
import {
  appendBookingMailHistory,
  listBookingMailHistory,
  removeBookingMailHistory,
  type BookingMailHistoryRow,
  type BookingMailHistoryType,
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

type RouteContext = {
  params: Promise<{ id: string }>;
};

const VALID_STATUSES = ["승인대기", "승인", "반려", "취소"];
const PATCH_VALID_STATUSES = [...VALID_STATUSES, BOOKING_STATUS.completed];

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

function buildBookingMailPayload(booking: AdminBookingRow) {
  const parsedEquipment = parseBookingEquipment(booking.equipment);

  return {
    email: booking.manual_email ?? booking.email ?? null,
    name: booking.manual_name ?? booking.name,
    company: booking.manual_company ?? booking.company,
    facility: booking.facility,
    bookingDate: booking.booking_date,
    startTime: booking.start_time,
    endTime: booking.end_time,
    hasExternalVisitors: parsedEquipment.hasExternalVisitors,
    visitorRosterSubmitted: parsedEquipment.visitorRoster.length > 0,
  };
}

async function recordMailHistoryIfSent(params: {
  bookingId: string;
  mailType: BookingMailHistoryType;
  recipient: string | null;
  sender: string;
  mailResult: { sent: boolean };
}) {
  if (!params.mailResult.sent) {
    return;
  }

  const recipient = String(params.recipient || "").trim().toLowerCase();
  const sender = String(params.sender || "").trim() || "system";

  if (!recipient) {
    return;
  }

  await appendBookingMailHistory({
    bookingId: params.bookingId,
    type: params.mailType,
    recipient,
    sender,
  });
}

async function sendStatusChangedMail(
  previousStatus: string,
  booking: AdminBookingRow,
  rejectionReason?: string
) {
  if (previousStatus === booking.status) {
    return null;
  }

  try {
    const mailPayload = buildBookingMailPayload(booking);

    if (booking.status === BOOKING_STATUS.approved) {
      const mailResult = await sendApprovedBookingMail(mailPayload);
      await recordMailHistoryIfSent({
        bookingId: booking.id,
        mailType: "approved",
        recipient: mailPayload.email,
        sender: "system",
        mailResult,
      });
      return mailResult;
    }

    if (booking.status === BOOKING_STATUS.rejected) {
      const mailResult = await sendRejectedBookingMail({
        ...mailPayload,
        rejectionReason,
      });
      await recordMailHistoryIfSent({
        bookingId: booking.id,
        mailType: "rejected",
        recipient: mailPayload.email,
        sender: "system",
        mailResult,
      });
      return mailResult;
    }
  } catch (error) {
    console.error("BOOKING STATUS MAIL ERROR:", error);
    return {
      sent: false,
      skipped: true,
      message: "예약은 변경되었지만 메일 발송에는 실패했습니다.",
    };
  }

  return null;
}

function timeToMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function isWeekend(dateStr: string) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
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
    return null;
  }

  return value.map((entry) => {
    const row = entry as Partial<VisitorEntry>;

    return {
      name: String(row?.name || "").trim(),
      phone: normalizeVisitorPhone(row?.phone || ""),
    };
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await safeCompleteFinishedApprovedBookings(supabaseAdmin);
    const seoulNow = getSeoulNowInfo();
    const siteConfig = await readSiteConfig();

    const { id } = await context.params;
    const body = await request.json();
    const action = String(body.action || "update").trim();

    if (!id) {
      return Response.json(
        { success: false, message: "예약 ID가 필요합니다." },
        { status: 400 }
      );
    }

    const { data: currentBookingData, error: currentBookingError } =
      await supabaseAdmin
        .from("bookings")
        .select(ADMIN_BOOKING_SELECT)
        .eq("id", id)
        .single();

    if (currentBookingError || !currentBookingData) {
      return Response.json(
        {
          success: false,
          message:
            currentBookingError?.message || "예약 정보를 찾을 수 없습니다.",
        },
        { status: 404 }
      );
    }

    const currentBooking = currentBookingData as unknown as AdminBookingRow;

    if (action === "send_mail") {
      const mailType = String(body.mail_type || "").trim();
      const sender = String(body.sender || "").trim() || "system";
      const rejectionReason = String(body.rejection_reason || "").trim();

      if (currentBooking.status === BOOKING_STATUS.pending) {
        return Response.json(
          {
            success: false,
            message: "승인대기 상태에서는 메일을 발송할 수 없습니다.",
          },
          { status: 400 }
        );
      }

      if (currentBooking.status === BOOKING_STATUS.canceled) {
        return Response.json(
          {
            success: false,
            message: "취소 상태에서는 메일을 발송할 수 없습니다.",
          },
          { status: 400 }
        );
      }

      const currentMailPayload = buildBookingMailPayload(currentBooking);
      const mailPayload = {
        email:
          String(body.email || "").trim().toLowerCase() ||
          currentMailPayload.email,
        name: String(body.name || "").trim() || currentMailPayload.name,
        company:
          String(body.company || "").trim() || currentMailPayload.company,
        facility:
          String(body.facility || "").trim() || currentMailPayload.facility,
        bookingDate:
          String(body.booking_date || "").trim() ||
          currentMailPayload.bookingDate,
        startTime:
          String(body.start_time || "").trim() || currentMailPayload.startTime,
        endTime:
          String(body.end_time || "").trim() || currentMailPayload.endTime,
        hasExternalVisitors:
          body.hasExternalVisitors == null
            ? currentMailPayload.hasExternalVisitors
            : Boolean(body.hasExternalVisitors),
        visitorRosterSubmitted:
          body.visitorRosterSubmitted == null
            ? currentMailPayload.visitorRosterSubmitted
            : Boolean(body.visitorRosterSubmitted),
      };

      if (mailType === "approved") {
        const mailResult = await sendApprovedBookingMail(mailPayload);
        if (!mailResult.sent) {
          return Response.json(
            { success: false, message: mailResult.message },
            { status: 400 }
          );
        }
        await recordMailHistoryIfSent({
          bookingId: currentBooking.id,
          mailType: "approved",
          recipient: mailPayload.email,
          sender,
          mailResult,
        });

        return Response.json({
          success: true,
          message: mailResult.message,
          mailHistory: await listBookingMailHistory(currentBooking.id),
        });
      }

      if (mailType === "visitor_roster_request") {
        if (!mailPayload.hasExternalVisitors) {
          return Response.json(
            {
              success: false,
              message: "외부 출입 인원 조건이 없는 예약입니다.",
            },
            { status: 400 }
          );
        }

        const mailResult = await sendVisitorRosterRequestMail(mailPayload);
        if (!mailResult.sent) {
          return Response.json(
            { success: false, message: mailResult.message },
            { status: 400 }
          );
        }
        await recordMailHistoryIfSent({
          bookingId: currentBooking.id,
          mailType: "visitor_roster_request",
          recipient: mailPayload.email,
          sender,
          mailResult,
        });

        return Response.json({
          success: true,
          message: mailResult.message,
          mailHistory: await listBookingMailHistory(currentBooking.id),
        });
      }

      if (mailType === "rejected") {
        if (!rejectionReason) {
          return Response.json(
            { success: false, message: "반려 메일 발송 시 반려 사유를 입력해 주세요." },
            { status: 400 }
          );
        }

        const mailResult = await sendRejectedBookingMail({
          ...mailPayload,
          rejectionReason,
        });
        if (!mailResult.sent) {
          return Response.json(
            { success: false, message: mailResult.message },
            { status: 400 }
          );
        }
        await recordMailHistoryIfSent({
          bookingId: currentBooking.id,
          mailType: "rejected",
          recipient: mailPayload.email,
          sender,
          mailResult,
        });

        return Response.json({
          success: true,
          message: mailResult.message,
          mailHistory: await listBookingMailHistory(currentBooking.id),
        });
      }

      return Response.json(
        { success: false, message: "메일 발송 종류가 올바르지 않습니다." },
        { status: 400 }
      );
    }

    if (action === "status") {
      const status = String(body.status || "").trim();
      const rejectionReason = String(body.rejection_reason || "").trim();

      if (!PATCH_VALID_STATUSES.includes(status)) {
        return Response.json(
          { success: false, message: "예약 상태값이 올바르지 않습니다." },
          { status: 400 }
        );
      }

      if (
        currentBooking.status !== BOOKING_STATUS.rejected &&
        status === BOOKING_STATUS.rejected &&
        !rejectionReason
      ) {
        return Response.json(
          { success: false, message: "반려 처리 시 반려 사유를 입력해 주세요." },
          { status: 400 }
        );
      }

      const { data, error } = await supabaseAdmin
        .from("bookings")
        .update({ status })
        .eq("id", id)
        .select(ADMIN_BOOKING_SELECT)
        .single();

      if (error) {
        return Response.json(
          { success: false, message: error.message },
          { status: 500 }
        );
      }

      const booking = data as unknown as AdminBookingRow;
      const mailResult = await sendStatusChangedMail(
        currentBooking.status,
        booking,
        rejectionReason
      );

      return Response.json({
        success: true,
        message: mailResult?.message || "예약 상태가 변경되었습니다.",
        booking: toAdminBookingResponse(
          booking,
          seoulNow,
          await listBookingMailHistory(booking.id)
        ),
      });
    }

    const company = String(body.company || "").trim();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const facility = String(body.facility || "").trim();
    const bookingDate = String(body.booking_date || "").trim();
    const startTime = String(body.start_time || "").trim();
    const endTime = String(body.end_time || "").trim();
    const peopleCount = Number(body.people_count || 0);
    const purpose = String(body.purpose || "").trim();
    const status = String(body.status || "").trim();
    const rejectionReason = String(body.rejection_reason || "").trim();
    const equipment = Array.isArray(body.equipment)
     ? body.equipment
      .map((item: unknown) => String(item).trim())
      .filter(Boolean)
     : [];
    const visitorRosterInput = sanitizeVisitorRoster(body.visitorRoster);
    const parsedCurrentEquipment = parseBookingEquipment(currentBooking.equipment);
    const visitorRoster =
      visitorRosterInput ?? parsedCurrentEquipment.visitorRoster;

    if (!company || !name || !email) {
      return Response.json(
        { success: false, message: "업체명, 예약자명, 이메일을 확인해 주세요." },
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
        { success: false, message: "시설 정보가 올바르지 않습니다." },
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

    if (!PATCH_VALID_STATUSES.includes(status)) {
      return Response.json(
        { success: false, message: "예약 상태값이 올바르지 않습니다." },
        { status: 400 }
      );
    }

    if (
      currentBooking.status !== BOOKING_STATUS.rejected &&
      status === BOOKING_STATUS.rejected &&
      !rejectionReason
    ) {
      return Response.json(
        { success: false, message: "반려 처리 시 반려 사유를 입력해 주세요." },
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
          message: "출입 명단의 성함과 전화번호를 모두 입력해 주세요.",
        },
        { status: 400 }
      );
    }

    const filledVisitorRoster = visitorRoster.filter(
      (entry) => entry.name && entry.phone
    );

    const hasInvalidVisitorPhone = filledVisitorRoster.some(
      (entry) => !/^\d{3}-\d{4}-\d{4}$/.test(entry.phone)
    );

    if (hasInvalidVisitorPhone) {
      return Response.json(
        {
          success: false,
          message: "출입 명단 전화번호는 010-0000-0000 형식으로 입력해 주세요.",
        },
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

    const { data: existingBookings, error: existingError } = await supabaseAdmin
      .from("bookings")
      .select("id, facility, start_time, end_time, status")
      .eq("booking_date", bookingDate)
      .neq("id", id)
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
      .update({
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
          hasExternalVisitors: parsedCurrentEquipment.hasExternalVisitors,
          visitorRoster: filledVisitorRoster,
          sentVisitorReminderDates:
            parsedCurrentEquipment.sentVisitorReminderDates,
          sentTelegramReminderKeys:
            parsedCurrentEquipment.sentTelegramReminderKeys,
        }),
        status,
      })
      .eq("id", id)
      .select(ADMIN_BOOKING_SELECT)
      .single();

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    const booking = data as unknown as AdminBookingRow;
    const mailResult = await sendStatusChangedMail(
      currentBooking.status,
      booking,
      rejectionReason
    );

    return Response.json({
      success: true,
      message: mailResult?.message || "예약이 수정되었습니다.",
      booking: toAdminBookingResponse(
        booking,
        seoulNow,
        await listBookingMailHistory(booking.id)
      ),
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "예약 수정 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    if (!id) {
      return Response.json(
        { success: false, message: "예약 ID가 필요합니다." },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin.from("bookings").delete().eq("id", id);

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    await removeBookingMailHistory(id);

    return Response.json({
      success: true,
      message: "예약이 삭제되었습니다.",
    });
  } catch (error) {
    console.error("ADMIN BOOKING DELETE ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "예약 삭제 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
