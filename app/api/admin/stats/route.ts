import { createClient } from "@supabase/supabase-js";
import {
  BOOKING_STAT_STATUSES,
  getEffectiveBookingStatus,
  getSeoulNowInfo,
  safeCompleteFinishedApprovedBookings,
} from "@/lib/booking-status";
import { getFacilityDisplayGroup, sortFacilities } from "@/lib/site-config";
import { readSiteConfig } from "@/lib/site-config-store";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
}

if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

type BookingStatRow = {
  facility: string;
  booking_date: string;
  end_time: string;
  people_count: number | null;
  status: string;
};

type HolidayRow = {
  holiday_date: string;
};

type StatsWeek = {
  index: number;
  label: string;
  startDay: number;
  endDay: number;
};

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function getDaysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function toIsoDate(year: number, month: number, day: number) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function isWeekend(dateStr: string) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
}

function getWeekOfMonth(year: number, month: number, day: number) {
  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return Math.floor((firstDayOfWeek + day - 1) / 7) + 1;
}

function buildStatsWeeks(year: number, month: number, daysInMonth: number) {
  const weekMap = new Map<number, StatsWeek>();

  for (let day = 1; day <= daysInMonth; day += 1) {
    const index = getWeekOfMonth(year, month, day);
    const existing = weekMap.get(index);

    if (!existing) {
      weekMap.set(index, {
        index,
        label: `${index}주차`,
        startDay: day,
        endDay: day,
      });
      continue;
    }

    existing.endDay = day;
  }

  return Array.from(weekMap.values()).sort((a, b) => a.index - b.index);
}

export async function GET(request: Request) {
  try {
    await safeCompleteFinishedApprovedBookings(supabaseAdmin);
    const seoulNow = getSeoulNowInfo();
    const siteConfig = await readSiteConfig();
    const statsFacilities = sortFacilities(siteConfig.facilities).map(
      (facility) => ({
        group: getFacilityDisplayGroup(facility.category),
        name: facility.name,
      })
    );

    const { searchParams } = new URL(request.url);
    const year = Number(searchParams.get("year"));
    const month = Number(searchParams.get("month"));

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return Response.json(
        { success: false, message: "조회 연도를 확인해 주세요." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return Response.json(
        { success: false, message: "조회 월을 확인해 주세요." },
        { status: 400 }
      );
    }

    const daysInMonth = getDaysInMonth(year, month);
    const monthStart = toIsoDate(year, month, 1);
    const monthEnd = toIsoDate(year, month, daysInMonth);

    const [{ data: holidays, error: holidayError }, { data: bookings, error: bookingError }] =
      await Promise.all([
        supabaseAdmin
          .from("holidays")
          .select("holiday_date")
          .gte("holiday_date", monthStart)
          .lte("holiday_date", monthEnd),
        supabaseAdmin
          .from("bookings")
          .select("facility, booking_date, end_time, people_count, status")
          .gte("booking_date", monthStart)
          .lte("booking_date", monthEnd)
          .order("booking_date", { ascending: true })
          .order("start_time", { ascending: true }),
      ]);

    if (holidayError) {
      return Response.json(
        { success: false, message: holidayError.message },
        { status: 500 }
      );
    }

    if (bookingError) {
      return Response.json(
        { success: false, message: bookingError.message },
        { status: 500 }
      );
    }

    const holidaySet = new Set(
      ((holidays ?? []) as HolidayRow[]).map((holiday) => holiday.holiday_date)
    );

    const nonOperationalDays: number[] = [];
    const operationalDays: number[] = [];
    const weeks = buildStatsWeeks(year, month, daysInMonth);

    for (let day = 1; day <= daysInMonth; day += 1) {
      const isoDate = toIsoDate(year, month, day);
      if (isWeekend(isoDate) || holidaySet.has(isoDate)) {
        nonOperationalDays.push(day);
      } else {
        operationalDays.push(day);
      }
    }

    const facilityIndexMap = new Map<string, number>(
      statsFacilities.map((facility, index) => [facility.name, index])
    );

    const counts = statsFacilities.map(() => Array(daysInMonth).fill(0));
    const totalBookings = statsFacilities.map(() => 0);
    const totalPeople = statsFacilities.map(() => 0);
    const weeklyStats = statsFacilities.map(() =>
      weeks.map(() => ({
        bookings: 0,
        people: 0,
      }))
    );

    for (const booking of (bookings ?? []) as BookingStatRow[]) {
      const effectiveStatus = getEffectiveBookingStatus(
        booking.status,
        booking.booking_date,
        booking.end_time,
        seoulNow
      );

      if (
        !BOOKING_STAT_STATUSES.includes(
          effectiveStatus as (typeof BOOKING_STAT_STATUSES)[number]
        )
      ) {
        continue;
      }

      const facilityIndex = facilityIndexMap.get(booking.facility);
      if (facilityIndex === undefined) {
        continue;
      }

      const day = Number(booking.booking_date.slice(8, 10));
      if (!Number.isInteger(day) || day < 1 || day > daysInMonth) {
        continue;
      }

      counts[facilityIndex][day - 1] += 1;
      totalBookings[facilityIndex] += 1;
      totalPeople[facilityIndex] += booking.people_count ?? 0;

      const weekIndex = getWeekOfMonth(year, month, day) - 1;
      const weeklyCell = weeklyStats[facilityIndex]?.[weekIndex];
      if (weeklyCell) {
        weeklyCell.bookings += 1;
        weeklyCell.people += booking.people_count ?? 0;
      }
    }

    const nonOperationalSet = new Set(nonOperationalDays);
    const operationalDayCount = operationalDays.length;

    const utilizationByFacility = statsFacilities.map((facility, index) => {
      let usedDays = 0;

      for (let day = 1; day <= daysInMonth; day += 1) {
        if (nonOperationalSet.has(day)) {
          continue;
        }

        if ((counts[index][day - 1] ?? 0) > 0) {
          usedDays += 1;
        }
      }

      const rate =
        operationalDayCount > 0
          ? Math.round((usedDays / operationalDayCount) * 1000) / 10
          : 0;

      return {
        group: facility.group,
        name: facility.name,
        operationalDays: operationalDayCount,
        usedDays,
        rate,
        totalBookings: totalBookings[index],
        totalPeople: totalPeople[index],
      };
    });

    const weeklyByFacility = statsFacilities.map((facility, index) => ({
      group: facility.group,
      name: facility.name,
      weekly: weeklyStats[index],
    }));

    return Response.json({
      success: true,
      year,
      month,
      daysInMonth,
      nonOperationalDays,
      operationalDays,
      operationalDayCount,
      weeks,
      facilities: statsFacilities,
      counts,
      utilizationByFacility,
      weeklyByFacility,
    });
  } catch (error) {
    console.error("ADMIN STATS GET ERROR:", error);
    return Response.json(
      { success: false, message: "통계 조회 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
