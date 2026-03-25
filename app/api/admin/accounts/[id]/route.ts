import { createClient } from "@supabase/supabase-js";
import {
  removeAdminOrganization,
  setAdminOrganization,
} from "@/lib/admin-account-store";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
}

if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

type RouteContext = {
  params: Promise<{ id: string }>;
};

type AdminAccountRow = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
};

const ADMIN_ACCOUNT_SELECT = [
  "id",
  "name",
  "phone",
  "email",
  "is_active",
  "created_at",
].join(", ");

function normalizePhone(phone: string) {
  return String(phone || "").replace(/[^0-9]/g, "");
}

function formatPhone(phone: string) {
  const digits = normalizePhone(phone).slice(0, 11);

  if (digits.length <= 3) return digits;
  if (digits.length <= 7) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }

  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    if (!id) {
      return Response.json(
        { success: false, message: "관리자 ID가 필요합니다." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const name = String(body.name || "").trim();
    const phone = normalizePhone(body.phone || "");
    const organization = String(body.organization || "").trim();

    if (!name) {
      return Response.json(
        { success: false, message: "관리자 이름을 입력해 주세요." },
        { status: 400 }
      );
    }

    if (phone.length < 10) {
      return Response.json(
        {
          success: false,
          message: "전화번호를 010-1234-5678 형식으로 입력해 주세요.",
        },
        { status: 400 }
      );
    }

    if (!organization) {
      return Response.json(
        { success: false, message: "소속을 입력해 주세요." },
        { status: 400 }
      );
    }

    const { data: existingRows, error: existingError } = await supabaseAdmin
      .from("admin_accounts")
      .select("id, name, phone, is_active")
      .eq("is_active", true)
      .eq("name", name)
      .neq("id", id);

    if (existingError) {
      return Response.json(
        { success: false, message: existingError.message },
        { status: 500 }
      );
    }

    const duplicated = (existingRows ?? []).some(
      (row) => normalizePhone(String(row.phone || "")) === phone
    );

    if (duplicated) {
      return Response.json(
        { success: false, message: "이미 등록된 관리자입니다." },
        { status: 409 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("admin_accounts")
      .update({
        name,
        phone: formatPhone(phone),
      })
      .eq("id", id)
      .select(ADMIN_ACCOUNT_SELECT)
      .single();

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    const updatedAdmin = (data as unknown) as AdminAccountRow;
    await setAdminOrganization(id, organization);

    return Response.json({
      success: true,
      message: "관리자 정보가 수정되었습니다.",
      admin: {
        ...updatedAdmin,
        organization,
      },
    });
  } catch (error) {
    console.error("ADMIN ACCOUNT PATCH ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "관리자 수정 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    if (!id) {
      return Response.json(
        { success: false, message: "관리자 ID가 필요합니다." },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin
      .from("admin_accounts")
      .update({ is_active: false })
      .eq("id", id);

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    await removeAdminOrganization(id);

    return Response.json({
      success: true,
      message: "관리자가 삭제되었습니다.",
    });
  } catch (error) {
    console.error("ADMIN ACCOUNT DELETE ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "관리자 삭제 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
