import { readSiteConfig, writeSiteConfig } from "@/lib/site-config-store";

export async function GET() {
  try {
    const config = await readSiteConfig();
    return Response.json({
      success: true,
      ...config,
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "시설 설정을 불러오는 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const config = await writeSiteConfig({
      facilities: body.facilities,
      equipments: body.equipments,
    });

    return Response.json({
      success: true,
      message: "시설 설정이 저장되었습니다.",
      ...config,
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { success: false, message: "시설 설정 저장 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
