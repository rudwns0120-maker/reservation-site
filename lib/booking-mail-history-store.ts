import { randomUUID } from "node:crypto";
import {
  readAppDataJson,
  removeAppDataObject,
  writeAppDataJson,
} from "@/lib/supabase-app-data";

export type BookingMailHistoryType =
  | "approved"
  | "rejected"
  | "visitor_roster_request";

export type BookingMailHistoryRow = {
  id: string;
  bookingId: string;
  type: BookingMailHistoryType;
  recipient: string;
  sender: string;
  sentAt: string;
};

const BOOKING_MAIL_HISTORY_OBJECT_PATH = "booking-mail-history.json";

function normalizeRows(input: unknown) {
  if (!Array.isArray(input)) {
    return [] as BookingMailHistoryRow[];
  }

  return input
    .map((row) => ({
      id: String((row as { id?: string }).id || "").trim(),
      bookingId: String((row as { bookingId?: string }).bookingId || "").trim(),
      type: String((row as { type?: string }).type || "").trim() as BookingMailHistoryType,
      recipient: String((row as { recipient?: string }).recipient || "")
        .trim()
        .toLowerCase(),
      sender: String((row as { sender?: string }).sender || "").trim(),
      sentAt: String((row as { sentAt?: string }).sentAt || "").trim(),
    }))
    .filter(
      (row) =>
        row.id &&
        row.bookingId &&
        row.recipient &&
        row.sender &&
        row.sentAt &&
        ["approved", "rejected", "visitor_roster_request"].includes(row.type)
    );
}

async function readRows() {
  const stored = await readAppDataJson<unknown[]>(BOOKING_MAIL_HISTORY_OBJECT_PATH);
  return normalizeRows(stored);
}

async function writeRows(rows: BookingMailHistoryRow[]) {
  if (rows.length === 0) {
    await removeAppDataObject(BOOKING_MAIL_HISTORY_OBJECT_PATH);
    return;
  }

  await writeAppDataJson(BOOKING_MAIL_HISTORY_OBJECT_PATH, rows);
}

export async function listBookingMailHistory(bookingId: string) {
  const targetBookingId = String(bookingId || "").trim();

  if (!targetBookingId) {
    return [] as BookingMailHistoryRow[];
  }

  const rows = await readRows();
  return rows
    .filter((row) => row.bookingId === targetBookingId)
    .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());
}

export async function getBookingMailHistoryMap(bookingIds?: string[]) {
  const targetIds = new Set(
    (bookingIds ?? []).map((bookingId) => String(bookingId || "").trim()).filter(Boolean)
  );
  const rows = await readRows();
  const filteredRows =
    targetIds.size > 0
      ? rows.filter((row) => targetIds.has(row.bookingId))
      : rows;

  const map = new Map<string, BookingMailHistoryRow[]>();

  for (const row of filteredRows) {
    const current = map.get(row.bookingId) ?? [];
    current.push(row);
    map.set(row.bookingId, current);
  }

  for (const [bookingId, bookingRows] of map.entries()) {
    map.set(
      bookingId,
      bookingRows.sort(
        (a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime()
      )
    );
  }

  return map;
}

export async function appendBookingMailHistory(params: {
  bookingId: string;
  type: BookingMailHistoryType;
  recipient: string;
  sender: string;
  sentAt?: string;
}) {
  const bookingId = String(params.bookingId || "").trim();
  const recipient = String(params.recipient || "").trim().toLowerCase();
  const sender = String(params.sender || "").trim();

  if (!bookingId || !recipient || !sender) {
    return null;
  }

  const rows = await readRows();
  const nextRow: BookingMailHistoryRow = {
    id: randomUUID(),
    bookingId,
    type: params.type,
    recipient,
    sender,
    sentAt: String(params.sentAt || new Date().toISOString()).trim(),
  };

  rows.push(nextRow);
  await writeRows(rows);

  return nextRow;
}

export async function removeBookingMailHistory(bookingId: string) {
  const targetBookingId = String(bookingId || "").trim();

  if (!targetBookingId) {
    return;
  }

  const rows = await readRows();
  const nextRows = rows.filter((row) => row.bookingId !== targetBookingId);
  await writeRows(nextRows);
}
