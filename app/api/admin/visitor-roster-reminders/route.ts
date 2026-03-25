export async function GET() {
  return Response.json(
    {
      success: false,
      message: "출입 명단 제출 요청 자동 메일 기능은 현재 사용하지 않습니다.",
    },
    { status: 410 }
  );
}

export async function POST() {
  return GET();
}
