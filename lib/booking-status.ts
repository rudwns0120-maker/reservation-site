import type { SupabaseClient } from "@supabase/supabase-js";

export const BOOKING_STATUS = {
  pending: "승인대기",
  approved: "승인",
  completed: "이용완료",
  rejected: "반려",
  canceled: "취소",
} as const;

export const BOOKING_BOARD_VISIBLE_STATUSES = [
  BOOKING_STATUS.pending,
  BOOKING_STATUS.approved,
  BOOKING_STATUS.completed,
] as const;

export const BOOKING_CONFLICT_STATUSES = [
  BOOKING_STATUS.pending,
  BOOKING_STATUS.approved,
] as const;

export const BOOKING_STAT_STATUSES = [
  BOOKING_STATUS.approved,
  BOOKING_STATUS.completed,
] as const;

type MinimalSupabaseClient = SupabaseClient;

type ApprovedBookingRow = {
  id: string;
  booking_date: string;
  end_time: string;
  status: string;
};

function timeToMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function getSeoulNowInfo() {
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

  return {
    date: `${map.year}-${map.month}-${map.day}`,
    minutes: Number(map.hour) * 60 + Number(map.minute),
  };
}

export function hasBookingEnded(
  bookingDate: string,
  endTime: string,
  now = getSeoulNowInfo()
) {
  if (!bookingDate || !endTime) {
    return false;
  }

  if (bookingDate < now.date) {
    return true;
  }

  if (bookingDate > now.date) {
    return false;
  }

  return timeToMinutes(endTime) <= now.minutes;
}

export function getEffectiveBookingStatus(
  status: string,
  bookingDate: string,
  endTime: string,
  now = getSeoulNowInfo()
) {
  if (status === BOOKING_STATUS.approved && hasBookingEnded(bookingDate, endTime, now)) {
    return BOOKING_STATUS.completed;
  }

  return status;
}

export async function completeFinishedApprovedBookings(
  supabaseAdmin: MinimalSupabaseClient
) {
  const seoulNow = getSeoulNowInfo();

  const { data, error } = await supabaseAdmin
    .from("bookings")
    .select("id, booking_date, end_time, status")
    .lte("booking_date", seoulNow.date);

  if (error) {
    throw error;
  }

  const completedIds = ((data ?? []) as ApprovedBookingRow[])
    .filter((booking) => booking.status === BOOKING_STATUS.approved)
    .filter((booking) =>
      hasBookingEnded(booking.booking_date, booking.end_time, seoulNow)
    )
    .map((booking) => booking.id);

  if (completedIds.length === 0) {
    return 0;
  }

  const { error: updateError } = await supabaseAdmin
    .from("bookings")
    .update({ status: BOOKING_STATUS.completed })
    .in("id", completedIds);

  if (updateError) {
    throw updateError;
  }

  return completedIds.length;
}

export async function safeCompleteFinishedApprovedBookings(
  supabaseAdmin: MinimalSupabaseClient
) {
  try {
    const updatedCount = await completeFinishedApprovedBookings(supabaseAdmin);
    return { ok: true as const, updatedCount };
  } catch (error) {
    console.error("AUTO COMPLETE BOOKINGS ERROR:", error);
    return { ok: false as const, updatedCount: 0, error };
  }
}
