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

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const action = String(body.action || "update").trim();

    if (!id) {
      return Response.json(
        { success: false, message: "기업 ID가 필요합니다." },
        { status: 400 }
      );
    }

    if (action === "moveUp" || action === "moveDown") {
      const { data: current, error: currentError } = await supabaseAdmin
        .from("companies")
        .select("id, sort_order")
        .eq("id", id)
        .single();

      if (currentError || !current) {
        return Response.json(
          { success: false, message: "기업 정보를 찾을 수 없습니다." },
          { status: 404 }
        );
      }

      const targetQuery =
        action === "moveUp"
          ? supabaseAdmin
              .from("companies")
              .select("id, sort_order")
              .lt("sort_order", current.sort_order)
              .order("sort_order", { ascending: false })
              .limit(1)
          : supabaseAdmin
              .from("companies")
              .select("id, sort_order")
              .gt("sort_order", current.sort_order)
              .order("sort_order", { ascending: true })
              .limit(1);

      const { data: targetRows, error: targetError } = await targetQuery;

      if (targetError) {
        return Response.json(
          { success: false, message: targetError.message },
          { status: 500 }
        );
      }

      const target = targetRows?.[0];

      if (!target) {
        return Response.json({
          success: true,
          message: "더 이상 이동할 수 없습니다.",
        });
      }

      const { error: updateCurrentError } = await supabaseAdmin
        .from("companies")
        .update({ sort_order: target.sort_order })
        .eq("id", current.id);

      if (updateCurrentError) {
        return Response.json(
          { success: false, message: updateCurrentError.message },
          { status: 500 }
        );
      }

      const { error: updateTargetError } = await supabaseAdmin
        .from("companies")
        .update({ sort_order: current.sort_order })
        .eq("id", target.id);

      if (updateTargetError) {
        return Response.json(
          { success: false, message: updateTargetError.message },
          { status: 500 }
        );
      }

      return Response.json({
        success: true,
        message: "순서가 변경되었습니다.",
      });
    }

    const payload = {
      name: String(body.name ?? "").trim(),
      room_no: String(body.room_no ?? "").trim(),
      representative: String(body.representative ?? "").trim(),
      phone: String(body.phone ?? "").trim(),
      email: String(body.email ?? "").trim(),
      note: String(body.note ?? "").trim(),
    };

    if (!payload.name) {
      return Response.json(
        { success: false, message: "기업명을 입력해 주세요." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("companies")
      .update(payload)
      .eq("id", id)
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
      { success: false, message: "기업 수정 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    if (!id) {
      return Response.json(
        { success: false, message: "기업 ID가 필요합니다." },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin.from("companies").delete().eq("id", id);

    if (error) {
      return Response.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      message: "기업이 삭제되었습니다.",
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "기업 삭제 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}