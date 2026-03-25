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
      .from("holidays")
      .select("id, holiday_date, name")
      .order("holiday_date", { ascending: true });

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      holidays: data ?? [],
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "휴관일 목록 조회 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}