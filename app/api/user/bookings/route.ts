import { createClient } from "@supabase/supabase-js";
import {
  BOOKING_STATUS,
  getEffectiveBookingStatus,
  getSeoulNowInfo,
  safeCompleteFinishedApprovedBookings,
} from "@/lib/booking-status";
import { parseBookingEquipment } from "@/lib/booking-equipment";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
}

if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

type BookingRow = {
  id: string;
  profile_id: string;
  company: string;
  name: string;
  email: string;
  facility: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  people_count: number;
  purpose: string;
  equipment: string[] | null;
  status: string;
  created_at: string;
};

export async function GET(request: Request) {
  try {
    await safeCompleteFinishedApprovedBookings(supabaseAdmin);
    const seoulNow = getSeoulNowInfo();

    const { searchParams } = new URL(request.url);
    const profileId = String(searchParams.get("profileId") || "").trim();
    const filterDate = String(searchParams.get("date") || "").trim();

    if (!profileId) {
      return Response.json(
        { success: false, message: "사용자 정보가 올바르지 않습니다." },
        { status: 400 }
      );
    }

    let query = supabaseAdmin
      .from("bookings")
      .select(
        "id, profile_id, company, name, email, facility, booking_date, start_time, end_time, people_count, purpose, equipment, status, created_at"
      )
      .eq("profile_id", profileId)
      .neq("status", BOOKING_STATUS.canceled)
      .order("booking_date", { ascending: false })
      .order("start_time", { ascending: true });

    if (filterDate) {
      query = query.eq("booking_date", filterDate);
    }

    const { data, error } = await query;

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    const bookings = ((data ?? []) as BookingRow[]).map((booking) => {
      const parsedEquipment = parseBookingEquipment(booking.equipment);

      return {
        id: booking.id,
        profileId: booking.profile_id,
        company: booking.company,
        name: booking.name,
        email: booking.email,
        facility: booking.facility,
        bookingDate: booking.booking_date,
        startTime: booking.start_time,
        endTime: booking.end_time,
        peopleCount: booking.people_count,
        purpose: booking.purpose,
        equipment: parsedEquipment.actualEquipment,
        hasExternalVisitors: parsedEquipment.hasExternalVisitors,
        visitorRoster: parsedEquipment.visitorRoster,
        status: getEffectiveBookingStatus(
          booking.status,
          booking.booking_date,
          booking.end_time,
          seoulNow
        ),
        createdAt: booking.created_at,
      };
    });

    return Response.json({
      success: true,
      bookings,
    });
  } catch (error) {
    console.error("USER BOOKINGS GET ERROR:", error);
    return Response.json(
      { success: false, message: "예약 내역 조회 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
