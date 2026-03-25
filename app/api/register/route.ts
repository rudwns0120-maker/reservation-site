import { createClient } from "@supabase/supabase-js";
import {
  hasVerifiedEmailVerification,
  removeEmailVerification,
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
    const company = String(body.company || "").trim();
    const name = String(body.name || "").trim();
    const email = normalizeEmail(body.email || "");
    const phone = normalizePhone(body.phone || "");

    if (!company) {
      return Response.json(
        { success: false, message: "기업명을 선택해 주세요." },
        { status: 400 }
      );
    }

    if (!name) {
      return Response.json(
        { success: false, message: "성함을 입력해 주세요." },
        { status: 400 }
      );
    }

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

    const isVerified = await hasVerifiedEmailVerification(email, phone);

    if (!isVerified) {
      return Response.json(
        { success: false, message: "이메일 인증을 완료해 주세요." },
        { status: 403 }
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

    const { error } = await supabaseAdmin.from("profiles").insert([
      {
        company,
        name,
        email,
        phone,
      },
    ]);

    if (error) {
      return Response.json(
        { success: false, message: `회원가입 실패: ${error.message}` },
        { status: 500 }
      );
    }

    await removeEmailVerification(email, phone);

    return Response.json({
      success: true,
      message: "회원가입이 완료되었습니다.",
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);
    return Response.json(
      { success: false, message: "회원가입 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
