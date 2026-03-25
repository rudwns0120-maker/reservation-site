import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  readAppDataJson,
  removeAppDataObject,
  writeAppDataJson,
} from "@/lib/supabase-app-data";

type EmailVerificationRow = {
  email: string;
  phone: string;
  code: string;
  verified: boolean;
  expires_at: string;
  requested_at: string;
  verified_at: string | null;
};

const EMAIL_VERIFICATION_OBJECT_PATH = "email-verifications.json";
const LEGACY_EMAIL_VERIFICATION_PATH = path.join(
  process.cwd(),
  "data",
  "email-verifications.json"
);

function nowIso() {
  return new Date().toISOString();
}

function isExpired(expiresAt: string) {
  return new Date(expiresAt).getTime() < Date.now();
}

function normalizeRows(input: unknown) {
  if (!Array.isArray(input)) {
    return [] as EmailVerificationRow[];
  }

  return input
    .map((row) => ({
      email: String((row as { email?: string }).email || "")
        .trim()
        .toLowerCase(),
      phone: String((row as { phone?: string }).phone || "").trim(),
      code: String((row as { code?: string }).code || "").trim(),
      verified: Boolean((row as { verified?: boolean }).verified),
      expires_at: String(
        (row as { expires_at?: string }).expires_at || ""
      ).trim(),
      requested_at: String(
        (row as { requested_at?: string }).requested_at || ""
      ).trim(),
      verified_at:
        (row as { verified_at?: string | null }).verified_at == null
          ? null
          : String((row as { verified_at?: string }).verified_at || "").trim(),
    }))
    .filter((row) => row.email && row.phone && row.expires_at);
}

async function readLegacyRows() {
  try {
    const raw = await readFile(LEGACY_EMAIL_VERIFICATION_PATH, "utf8");
    return normalizeRows(JSON.parse(raw));
  } catch {
    return [] as EmailVerificationRow[];
  }
}

async function readRows() {
  const stored = await readAppDataJson<unknown[]>(EMAIL_VERIFICATION_OBJECT_PATH);

  if (stored) {
    return normalizeRows(stored);
  }

  const legacyRows = await readLegacyRows();

  if (legacyRows.length > 0) {
    await writeAppDataJson(EMAIL_VERIFICATION_OBJECT_PATH, legacyRows);
    return legacyRows;
  }

  return [] as EmailVerificationRow[];
}

async function writeRows(rows: EmailVerificationRow[]) {
  if (rows.length === 0) {
    await removeAppDataObject(EMAIL_VERIFICATION_OBJECT_PATH);
    return;
  }

  await writeAppDataJson(EMAIL_VERIFICATION_OBJECT_PATH, rows);
}

async function readActiveRows() {
  const rows = await readRows();
  const activeRows = rows.filter((row) => !isExpired(row.expires_at));

  if (activeRows.length !== rows.length) {
    await writeRows(activeRows);
  }

  return activeRows;
}

function getKey(email: string, phone: string) {
  return `${email}::${phone}`;
}

export async function upsertEmailVerification(params: {
  email: string;
  phone: string;
  code: string;
  expiresAt: string;
}) {
  const rows = await readActiveRows();
  const key = getKey(params.email, params.phone);
  const nextRows = rows.filter((row) => getKey(row.email, row.phone) !== key);

  nextRows.push({
    email: params.email,
    phone: params.phone,
    code: params.code,
    verified: false,
    expires_at: params.expiresAt,
    requested_at: nowIso(),
    verified_at: null,
  });

  await writeRows(nextRows);
}

export async function verifyEmailVerificationCode(params: {
  email: string;
  phone: string;
  code: string;
}) {
  const rows = await readActiveRows();
  const key = getKey(params.email, params.phone);
  const target = rows.find((row) => getKey(row.email, row.phone) === key);

  if (!target) {
    return {
      success: false,
      message: "인증코드가 만료됐거나 요청 내역이 없습니다.",
    };
  }

  if (target.code !== params.code) {
    return {
      success: false,
      message: "인증코드가 일치하지 않습니다.",
    };
  }

  const verifiedUntil = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const nextRows = rows.map((row) => {
    if (getKey(row.email, row.phone) !== key) {
      return row;
    }

    return {
      ...row,
      code: "",
      verified: true,
      expires_at: verifiedUntil,
      verified_at: nowIso(),
    };
  });

  await writeRows(nextRows);

  return {
    success: true,
    message: "이메일 인증이 완료되었습니다.",
  };
}

export async function hasVerifiedEmailVerification(email: string, phone: string) {
  const rows = await readActiveRows();
  return rows.some(
    (row) =>
      row.email === email &&
      row.phone === phone &&
      row.verified === true &&
      !isExpired(row.expires_at)
  );
}

export async function removeEmailVerification(email: string, phone: string) {
  const rows = await readActiveRows();
  const nextRows = rows.filter(
    (row) => getKey(row.email, row.phone) !== getKey(email, phone)
  );
  await writeRows(nextRows);
}
