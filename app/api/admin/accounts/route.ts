import { createClient } from "@supabase/supabase-js";
import {
  getAdminOrganizationMap,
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

const ADMIN_REGISTRATION_CODE = "7007";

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

export async function GET() {
  try {
    const [organizationMap, adminResult] = await Promise.all([
      getAdminOrganizationMap(),
      supabaseAdmin
        .from("admin_accounts")
        .select(ADMIN_ACCOUNT_SELECT)
        .eq("is_active", true)
        .order("created_at", { ascending: false }),
    ]);

    const { data, error } = adminResult;

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      admins: (((data ?? []) as unknown) as AdminAccountRow[]).map((admin) => ({
        id: admin.id,
        name: admin.name,
        phone: formatPhone(admin.phone),
        email: admin.email ?? "",
        organization: organizationMap.get(admin.id) ?? "",
        created_at: admin.created_at,
      })),
    });
  } catch (error) {
    console.error("ADMIN ACCOUNT LIST ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "관리자 목록 조회 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const name = String(body.name || "").trim();
    const phone = normalizePhone(body.phone || "");
    const organization = String(body.organization || "").trim();
    const code = String(body.code || "").trim();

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

    if (code !== ADMIN_REGISTRATION_CODE) {
      return Response.json(
        { success: false, message: "관리자 등록 코드를 확인해 주세요." },
        { status: 403 }
      );
    }

    const { data: existingRows, error: existingError } = await supabaseAdmin
      .from("admin_accounts")
      .select(ADMIN_ACCOUNT_SELECT)
      .eq("name", name);

    if (existingError) {
      return Response.json(
        { success: false, message: existingError.message },
        { status: 500 }
      );
    }

    const matchedAdmin = (((existingRows ?? []) as unknown) as AdminAccountRow[]).find(
      (row) => normalizePhone(String(row.phone || "")) === phone
    );

    if (matchedAdmin) {
      const { data, error } = await supabaseAdmin
        .from("admin_accounts")
        .update({
          name,
          phone: formatPhone(phone),
          is_active: true,
        })
        .eq("id", matchedAdmin.id)
        .select(ADMIN_ACCOUNT_SELECT)
        .single();

      if (error) {
        return Response.json(
          { success: false, message: error.message },
          { status: 500 }
        );
      }

      await setAdminOrganization(matchedAdmin.id, organization);

      return Response.json({
        success: true,
        message: "기존 관리자 정보를 다시 활성화했습니다.",
        admin: {
          ...((data as unknown) as AdminAccountRow),
          organization,
        },
      });
    }

    const { data, error } = await supabaseAdmin
      .from("admin_accounts")
      .insert([
        {
          name,
          phone: formatPhone(phone),
          email: "",
          is_active: true,
        },
      ])
      .select(ADMIN_ACCOUNT_SELECT)
      .single();

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    const createdAdmin = (data as unknown) as AdminAccountRow;
    await setAdminOrganization(createdAdmin.id, organization);

    return Response.json({
      success: true,
      message: "관리자가 등록되었습니다.",
      admin: {
        ...createdAdmin,
        organization,
      },
    });
  } catch (error) {
    console.error("ADMIN ACCOUNT CREATE ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "관리자 등록 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
