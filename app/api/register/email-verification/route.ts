import { createClient } from "@supabase/supabase-js";
import { sendEmailVerificationMail } from "@/lib/booking-mail";
import {
  upsertEmailVerification,
  verifyEmailVerificationCode,
} from "@/lib/email-verification-store";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
}

if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

function normalizeEmail(value: string) {
  return String(value || "").trim().toLowerCase();
}

function normalizePhone(value: string) {
  const digits = String(value || "").replace(/[^0-9]/g, "").slice(0, 11);

  if (digits.length <= 3) return digits;
  if (digits.length <= 7) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidPhone(value: string) {
  return /^\d{3}-\d{4}-\d{4}$/.test(value);
}

function createVerificationCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function getDuplicateInfo(email: string, phone: string) {
  const [emailResult, phoneResult] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .limit(1),
    supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("phone", phone)
      .limit(1),
  ]);

  if (emailResult.error) {
    throw emailResult.error;
  }

  if (phoneResult.error) {
    throw phoneResult.error;
  }

  return {
    emailTaken: (emailResult.data ?? []).length > 0,
    phoneTaken: (phoneResult.data ?? []).length > 0,
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = normalizeEmail(body.email || "");
    const phone = normalizePhone(body.phone || "");
    const name = String(body.name || "").trim();

    if (!email || !isValidEmail(email)) {
      return Response.json(
        { success: false, message: "이메일 형식을 확인해 주세요." },
        { status: 400 }
      );
    }

    if (!phone || !isValidPhone(phone)) {
      return Response.json(
        { success: false, message: "연락처 형식을 확인해 주세요." },
        { status: 400 }
      );
    }

    const duplicateInfo = await getDuplicateInfo(email, phone);

    if (duplicateInfo.emailTaken) {
      return Response.json(
        { success: false, message: "이미 등록된 이메일 주소입니다." },
        { status: 409 }
      );
    }

    if (duplicateInfo.phoneTaken) {
      return Response.json(
        { success: false, message: "이미 등록된 연락처입니다." },
        { status: 409 }
      );
    }

    const code = createVerificationCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    await upsertEmailVerification({
      email,
      phone,
      code,
      expiresAt,
    });

    const mailResult = await sendEmailVerificationMail({
      email,
      name,
      code,
    });

    if (!mailResult.sent) {
      return Response.json(
        {
          success: false,
          message: mailResult.message || "인증 메일 발송에 실패했습니다.",
        },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      message: "인증코드를 이메일로 발송했습니다. 10분 내에 입력해 주세요.",
    });
  } catch (error) {
    console.error("REGISTER EMAIL VERIFICATION SEND ERROR:", error);
    return Response.json(
      { success: false, message: "인증코드 발송 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const email = normalizeEmail(body.email || "");
    const phone = normalizePhone(body.phone || "");
    const code = String(body.code || "").trim();

    if (!email || !isValidEmail(email)) {
      return Response.json(
        { success: false, message: "이메일 형식을 확인해 주세요." },
        { status: 400 }
      );
    }

    if (!phone || !isValidPhone(phone)) {
      return Response.json(
        { success: false, message: "연락처 형식을 확인해 주세요." },
        { status: 400 }
      );
    }

    if (!/^\d{6}$/.test(code)) {
      return Response.json(
        { success: false, message: "6자리 인증코드를 입력해 주세요." },
        { status: 400 }
      );
    }

    const result = await verifyEmailVerificationCode({
      email,
      phone,
      code,
    });

    if (!result.success) {
      return Response.json(result, { status: 400 });
    }

    return Response.json(result);
  } catch (error) {
    console.error("REGISTER EMAIL VERIFICATION CHECK ERROR:", error);
    return Response.json(
      { success: false, message: "이메일 인증 확인 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
