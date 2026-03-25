import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const holidayServiceKey = process.env.HOLIDAY_API_SERVICE_KEY;

if (!supabaseUrl) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
}

if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
}

if (!holidayServiceKey) {
  throw new Error("HOLIDAY_API_SERVICE_KEY is missing");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

type HolidayApiItem = {
  locdate?: number | string;
  dateName?: string;
  isHoliday?: string;
};

function toIsoDateFromLocdate(locdate: number | string) {
  const value = String(locdate);
  const year = value.slice(0, 4);
  const month = value.slice(4, 6);
  const day = value.slice(6, 8);
  return `${year}-${month}-${day}`;
}

async function fetchHolidayMonth(year: number, month: number) {
  const serviceKey = holidayServiceKey!;
  const url = new URL(
    "https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo"
  );

  url.searchParams.set("serviceKey", serviceKey);
  url.searchParams.set("solYear", String(year));
  url.searchParams.set("solMonth", String(month).padStart(2, "0"));
  url.searchParams.set("_type", "json");
  url.searchParams.set("numOfRows", "50");

  const response = await fetch(url.toString(), {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`공휴일 API 호출 실패: ${response.status}`);
  }

  const json = await response.json();
  const items = json?.response?.body?.items?.item;

  if (!items) return [];
  if (Array.isArray(items)) return items as HolidayApiItem[];
  return [items as HolidayApiItem];
}

async function runHolidaySync() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const years = [currentYear, currentYear + 1];

  const collected: { holiday_date: string; name: string }[] = [];

  for (const year of years) {
    for (let month = 1; month <= 12; month += 1) {
      const items = await fetchHolidayMonth(year, month);

      for (const item of items) {
        if (item.isHoliday !== "Y") continue;
        if (!item.locdate || !item.dateName) continue;

        collected.push({
          holiday_date: toIsoDateFromLocdate(item.locdate),
          name: String(item.dateName).trim(),
        });
      }
    }
  }

  const uniqueMap = new Map<string, { holiday_date: string; name: string }>();

  for (const item of collected) {
    uniqueMap.set(item.holiday_date, item);
  }

  const rows = Array.from(uniqueMap.values());

  if (rows.length === 0) {
    return {
      success: true,
      message: "동기화할 공휴일이 없습니다.",
      count: 0,
      years,
    };
  }

  const { error } = await supabaseAdmin
    .from("holidays")
    .upsert(rows, { onConflict: "holiday_date" });

  if (error) {
    throw new Error(`holidays 저장 실패: ${error.message}`);
  }

  return {
    success: true,
    message: "공휴일 동기화가 완료되었습니다.",
    count: rows.length,
    years,
  };
}

export async function GET() {
  try {
    const result = await runHolidaySync();
    return Response.json(result);
  } catch (error) {
    console.error("HOLIDAY SYNC ERROR:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "공휴일 동기화 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const result = await runHolidaySync();
    return Response.json(result);
  } catch (error) {
    console.error("HOLIDAY SYNC ERROR:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "공휴일 동기화 중 오류가 발생했습니다.",
      },
      { status: 500 }
    );
  }
}
