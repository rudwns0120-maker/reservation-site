import { createClient } from "@supabase/supabase-js";
import { getAdminOrganizationMap } from "@/lib/admin-account-store";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
}

if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

function normalizePhone(phone: string) {
  return String(phone || "").replace(/[^0-9]/g, "");
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const name = String(body.name || "").trim();
    const phone = normalizePhone(body.phone || "");

    if (!name) {
      return Response.json(
        { success: false, message: "성함을 입력해 주세요." },
        { status: 400 }
      );
    }

    if (!phone) {
      return Response.json(
        { success: false, message: "연락처를 입력해 주세요." },
        { status: 400 }
      );
    }

    const [organizationMap, adminResult] = await Promise.all([
      getAdminOrganizationMap(),
      supabaseAdmin
        .from("admin_accounts")
        .select("id, name, phone, email, is_active")
        .eq("name", name)
        .eq("is_active", true),
    ]);

    const { data, error } = adminResult;

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    const matched = (data || []).find(
      (admin) => normalizePhone(admin.phone) === phone
    );

    if (!matched) {
      return Response.json(
        { success: false, message: "관리자 정보가 일치하지 않습니다." },
        { status: 401 }
      );
    }

    return Response.json({
      success: true,
      admin: {
        id: matched.id,
        name: matched.name,
        phone: matched.phone,
        email: matched.email ?? "",
        organization: organizationMap.get(matched.id) ?? "",
      },
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "관리자 로그인 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
