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

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from("companies")
      .select(
        "id, name, sort_order, room_no, representative, phone, email, note"
      )
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      companies: data ?? [],
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "기업 목록 조회 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name || "").trim();

    if (!name) {
      return Response.json(
        { success: false, message: "기업명을 입력해 주세요." },
        { status: 400 }
      );
    }

    const { data: lastRow, error: orderError } = await supabaseAdmin
      .from("companies")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1);

    if (orderError) {
      return Response.json(
        { success: false, message: orderError.message },
        { status: 500 }
      );
    }

    const nextOrder = (lastRow?.[0]?.sort_order ?? 0) + 1;

    const { data, error } = await supabaseAdmin
      .from("companies")
      .insert([
        {
          name,
          sort_order: nextOrder,
          room_no: "",
          representative: "",
          phone: "",
          email: "",
          note: "",
        },
      ])
      .select(
        "id, name, sort_order, room_no, representative, phone, email, note"
      )
      .single();

    if (error) {
      if (error.code === "23505") {
        return Response.json(
          { success: false, message: "이미 등록된 기업명입니다." },
          { status: 409 }
        );
      }

      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      company: data,
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "기업 추가 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}