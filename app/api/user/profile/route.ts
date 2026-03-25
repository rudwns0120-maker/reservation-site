import { createClient } from "@supabase/supabase-js";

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

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const profileId = String(body.profileId || "").trim();
    const email = normalizeEmail(body.email || "");
    const phone = normalizePhone(body.phone || "");

    if (!profileId) {
      return Response.json(
        { success: false, message: "사용자 정보가 올바르지 않습니다." },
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
        { success: false, message: "휴대폰 번호 형식을 확인해 주세요." },
        { status: 400 }
      );
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("id, company, name, email, phone")
      .eq("id", profileId)
      .maybeSingle();

    if (profileError) {
      return Response.json(
        { success: false, message: profileError.message },
        { status: 500 }
      );
    }

    if (!profile) {
      return Response.json(
        { success: false, message: "사용자 정보를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const { data: duplicateProfiles, error: duplicateError } = await supabaseAdmin
      .from("profiles")
      .select("id, email, phone")
      .or(`email.eq.${email},phone.eq.${phone}`);

    if (duplicateError) {
      return Response.json(
        { success: false, message: duplicateError.message },
        { status: 500 }
      );
    }

    const emailTaken = (duplicateProfiles ?? []).some(
      (item) => item.id !== profileId && item.email === email
    );

    if (emailTaken) {
      return Response.json(
        { success: false, message: "이미 등록된 이메일 주소입니다." },
        { status: 409 }
      );
    }

    const phoneTaken = (duplicateProfiles ?? []).some(
      (item) => item.id !== profileId && item.phone === phone
    );

    if (phoneTaken) {
      return Response.json(
        { success: false, message: "이미 등록된 휴대폰 번호입니다." },
        { status: 409 }
      );
    }

    const { data: updated, error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({
        email,
        phone,
      })
      .eq("id", profileId)
      .select("id, company, name, email, phone")
      .single();

    if (updateError) {
      return Response.json(
        { success: false, message: updateError.message },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      user: updated,
      message: "내 정보가 수정되었습니다.",
    });
  } catch (error) {
    console.error("USER PROFILE PATCH ERROR:", error);
    return Response.json(
      { success: false, message: "내 정보 수정 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
