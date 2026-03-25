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

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();

    if (!email) {
      return Response.json(
        { success: false, message: "이메일 주소를 입력해 주세요." },
        { status: 400 }
      );
    }

    if (!phone) {
      return Response.json(
        { success: false, message: "연락처를 입력해 주세요." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("id, company, name, email, phone")
      .eq("email", email)
      .eq("phone", phone)
      .maybeSingle();

    if (error) {
      console.error("LOGIN QUERY ERROR:", error);
      return Response.json(
        {
          success: false,
          message: `로그인 확인 중 오류: ${error.message}`,
          details: error,
        },
        { status: 500 }
      );
    }

    if (!data) {
      return Response.json(
        { success: false, message: "등록되지 않은 정보입니다." },
        { status: 401 }
      );
    }

    return Response.json({
      success: true,
      user: {
        id: data.id,
        company: data.company,
        name: data.name,
        email: data.email,
        phone: data.phone,
      },
    });
  } catch (error) {
    console.error("LOGIN ROUTE ERROR:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "잘못된 요청입니다.",
      },
      { status: 400 }
    );
  }
}