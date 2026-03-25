import type { SupabaseClient } from "@supabase/supabase-js";
import { BOOKING_STATUS, getSeoulNowInfo } from "@/lib/booking-status";
import {
  composeBookingEquipment,
  parseBookingEquipment,
} from "@/lib/booking-equipment";
import { sendVisitorRosterReminderMail } from "@/lib/booking-mail";

type ReminderBookingRow = {
  id: string;
  company: string;
  name: string;
  email: string;
  facility: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  equipment: string[] | null;
  manual_company: string | null;
  manual_name: string | null;
  manual_email: string | null;
};

function addDays(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  const utc = Date.UTC(year, month - 1, day + days);
  const value = new Date(utc);
  const nextYear = value.getUTCFullYear();
  const nextMonth = String(value.getUTCMonth() + 1).padStart(2, "0");
  const nextDay = String(value.getUTCDate()).padStart(2, "0");

  return `${nextYear}-${nextMonth}-${nextDay}`;
}

export async function sendPendingVisitorRosterReminderEmails(
  supabaseAdmin: SupabaseClient
) {
  const seoulNow = getSeoulNowInfo();
  const tomorrowDate = addDays(seoulNow.date, 1);

  const { data, error } = await supabaseAdmin
    .from("bookings")
    .select(
      "id, company, name, email, facility, booking_date, start_time, end_time, equipment, manual_company, manual_name, manual_email"
    )
    .eq("status", BOOKING_STATUS.approved)
    .eq("booking_date", tomorrowDate);

  if (error) {
    throw error;
  }

  let sentCount = 0;
  let skippedCount = 0;

  for (const booking of (data ?? []) as ReminderBookingRow[]) {
    const parsedEquipment = parseBookingEquipment(booking.equipment);

    if (!parsedEquipment.hasExternalVisitors) {
      continue;
    }

    if (parsedEquipment.visitorRoster.length > 0) {
      continue;
    }

    if (parsedEquipment.sentVisitorReminderDates.includes(seoulNow.date)) {
      continue;
    }

    const mailResult = await sendVisitorRosterReminderMail({
      email: booking.manual_email ?? booking.email ?? null,
      name: booking.manual_name ?? booking.name,
      company: booking.manual_company ?? booking.company,
      facility: booking.facility,
      bookingDate: booking.booking_date,
      startTime: booking.start_time,
      endTime: booking.end_time,
      hasExternalVisitors: true,
      visitorRosterSubmitted: false,
    });

    if (mailResult.sent) {
      const { error: updateError } = await supabaseAdmin
        .from("bookings")
        .update({
          equipment: composeBookingEquipment({
            actualEquipment: parsedEquipment.actualEquipment,
            hasExternalVisitors: true,
            visitorRoster: [],
            sentVisitorReminderDates: [
              ...parsedEquipment.sentVisitorReminderDates,
              seoulNow.date,
            ],
            sentTelegramReminderKeys:
              parsedEquipment.sentTelegramReminderKeys,
          }),
        })
        .eq("id", booking.id);

      if (updateError) {
        throw updateError;
      }

      sentCount += 1;
      continue;
    }

    skippedCount += 1;
  }

  return {
    date: seoulNow.date,
    targetDate: tomorrowDate,
    sentCount,
    skippedCount,
  };
}
