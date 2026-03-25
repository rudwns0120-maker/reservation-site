"use client";

import { Fragment, useEffect, useEffectEvent, useMemo, useState } from "react";
import Link from "next/link";
import { AdminSiteConfigEditor } from "@/components/admin-site-config-editor";
import { EquipmentSelector } from "@/components/equipment-selector";
import {
  formatEquipmentSummary,
  validateEquipmentSelection,
  type VisitorEntry,
} from "@/lib/booking-equipment";
import {
  buildFacilityGroups,
  getFacilityEquipmentDefinitionsByName,
  sortFacilities,
  type SiteConfigData,
} from "@/lib/site-config";

type AdminTab =
  | "resMgmt"
  | "statusBoard"
  | "userMgmt"
  | "configMgmt"
  | "statsMgmt";

type ConfigSubTab = "companies" | "holidays" | "facilities" | "equipments";
type UserSubTab = "profiles" | "admins";

type AdminUser = {
  id: string;
  name: string;
  phone: string;
  email: string;
  organization?: string;
};

type CompanyRow = {
  id: string;
  name: string;
  sort_order: number;
  room_no: string | null;
  representative: string | null;
  phone: string | null;
  email: string | null;
  note: string | null;
};

type HolidayRow = {
  id: string;
  holiday_date: string;
  name: string;
};

type CompanyForm = {
  name: string;
  room_no: string;
  representative: string;
  phone: string;
  email: string;
  note: string;
};

type AdminBooking = {
  id: string;
  company: string;
  name: string;
  email: string;
  facility: string;
  category: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  people_count: number;
  purpose: string;
  equipment: string[] | null;
  status: string;
  created_at: string;
  is_manual?: boolean;
  manual_company?: string | null;
  manual_name?: string | null;
  manual_email?: string | null;
  manual_phone?: string | null;
  memo?: string | null;
  hasExternalVisitors?: boolean;
  visitorRoster?: VisitorEntry[];
  visitorRosterSubmitted?: boolean;
  mailHistory?: BookingMailHistoryEntry[];
};

type BookingMailHistoryEntry = {
  id: string;
  type: "approved" | "rejected" | "visitor_roster_request";
  recipient: string;
  sender: string;
  sentAt: string;
};

type BookingForm = {
  company: string;
  name: string;
  email: string;
  facility: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  people_count: string;
  purpose: string;
  equipment: string[];
  status: string;
  rejection_reason: string;
};

type ManualBookingForm = {
  company_selection: string;
  company: string;
  name: string;
  email: string;
  phone: string;
  facility: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  people_count: string;
  purpose: string;
  equipment: string[];
  memo: string;
  hasExternalVisitors: boolean;
};

type AdminProfile = {
  id: string;
  company: string;
  name: string;
  email: string;
  phone: string;
  created_at: string;
};

type AdminAccountRow = {
  id: string;
  name: string;
  phone: string;
  organization: string;
  created_at: string;
};

type AdminAccountForm = {
  name: string;
  phone: string;
  organization: string;
  code: string;
};

type BookingSearchForm = {
  date: string;
  facility: string;
  company: string;
  status: string;
};

type StatsFacility = {
  group: "제작지원시설" | "회의공간";
  name: string;
};

type StatsUtilizationRow = {
  group: "제작지원시설" | "회의공간";
  name: string;
  operationalDays: number;
  usedDays: number;
  rate: number;
  totalBookings: number;
  totalPeople: number;
};

type StatsWeek = {
  index: number;
  label: string;
  startDay: number;
  endDay: number;
};

type StatsWeeklyCell = {
  bookings: number;
  people: number;
};

type StatsWeeklyRow = {
  group: "제작지원시설" | "회의공간";
  name: string;
  weekly: StatsWeeklyCell[];
};

type MonthlyStatsData = {
  year: number;
  month: number;
  daysInMonth: number;
  nonOperationalDays: number[];
  operationalDays: number[];
  operationalDayCount: number;
  weeks: StatsWeek[];
  facilities: StatsFacility[];
  counts: number[][];
  utilizationByFacility: StatsUtilizationRow[];
  weeklyByFacility: StatsWeeklyRow[];
};

type StatusBoardCategory = "회의공간" | "제작지원시설";

type StatusBoardBooking = {
  id: string;
  facility: string;
  company: string;
  startTime: string;
  endTime: string;
  status: string;
};

type AdminVisitorRosterRow = VisitorEntry;

const EMPTY_COMPANY_FORM: CompanyForm = {
  name: "",
  room_no: "",
  representative: "",
  phone: "",
  email: "",
  note: "",
};

const EMPTY_BOOKING_FORM: BookingForm = {
  company: "",
  name: "",
  email: "",
  facility: "",
  booking_date: "",
  start_time: "09:00",
  end_time: "10:00",
  people_count: "1",
  purpose: "",
  equipment: [],
  status: "승인대기",
  rejection_reason: "",
};

const EMPTY_ADMIN_ACCOUNT_FORM: AdminAccountForm = {
  name: "",
  phone: "",
  organization: "",
  code: "",
};

const EMPTY_BOOKING_SEARCH_FORM: BookingSearchForm = {
  date: "",
  facility: "",
  company: "",
  status: "",
};

const ADMIN_TAB_VALUES = [
  "resMgmt",
  "statusBoard",
  "userMgmt",
  "configMgmt",
  "statsMgmt",
] as const;

const USER_SUB_TAB_VALUES = ["profiles", "admins"] as const;
const CONFIG_SUB_TAB_VALUES = [
  "companies",
  "holidays",
  "facilities",
  "equipments",
] as const;

function isAdminTab(value: string): value is AdminTab {
  return (ADMIN_TAB_VALUES as readonly string[]).includes(value);
}

function isUserSubTab(value: string): value is UserSubTab {
  return (USER_SUB_TAB_VALUES as readonly string[]).includes(value);
}

function isConfigSubTab(value: string): value is ConfigSubTab {
  return (CONFIG_SUB_TAB_VALUES as readonly string[]).includes(value);
}

function parseAdminHistoryState(search: string) {
  const params = new URLSearchParams(search);
  const rawTab = params.get("tab") || "";
  const rawUserTab = params.get("userTab") || "";
  const rawConfigTab = params.get("configTab") || "";

  return {
    tab: isAdminTab(rawTab) ? rawTab : ("resMgmt" as AdminTab),
    userSubTab: isUserSubTab(rawUserTab)
      ? rawUserTab
      : ("profiles" as UserSubTab),
    configSubTab: isConfigSubTab(rawConfigTab)
      ? rawConfigTab
      : ("companies" as ConfigSubTab),
  };
}

const ADMIN_REGISTRATION_CODE = "7007";

const EMPTY_MANUAL_BOOKING_FORM: ManualBookingForm = {
  company_selection: "",
  company: "",
  name: "",
  email: "",
  phone: "",
  facility: "",
  booking_date: "",
  start_time: "09:00",
  end_time: "10:00",
  people_count: "1",
  purpose: "",
  equipment: [],
  memo: "",
  hasExternalVisitors: false,
};

const START_HOURS = [
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
];

const END_HOURS = [
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
];

const MANUAL_COMPANY_OTHER_VALUE = "__OTHER__";
const STATUS_BOARD_TIME_SLOTS = [
  "09:00~10:00",
  "10:00~11:00",
  "11:00~12:00",
  "12:00~13:00",
  "13:00~14:00",
  "14:00~15:00",
  "15:00~16:00",
  "16:00~17:00",
  "17:00~18:00",
  "18:00~19:00",
];
const STATUS_BOARD_API_CATEGORIES: Record<StatusBoardCategory, string[]> = {
  회의공간: ["회의공간"],
  제작지원시설: ["제작지원시설_스튜디오", "제작지원시설_편집실"],
};

function statusBadgeClass(status: string) {
  if (status === "승인") return "bg-sky-100 text-blue-700";
  if (status === "이용완료") return "bg-gray-100 text-gray-500";
  if (status === "반려") return "bg-pink-100 text-red-600";
  if (status === "취소") return "bg-red-500 text-white";
  return "bg-gray-200 text-black";
}

function renderCreatedAtText(createdAt: string) {
  if (!createdAt) return "-";
  return createdAt.replace("T", " ").slice(0, 16);
}

function renderMailSentAtText(sentAt: string) {
  if (!sentAt) return "-";

  const value = new Date(sentAt);

  if (Number.isNaN(value.getTime())) {
    return renderCreatedAtText(sentAt);
  }

  return value.toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function renderMailHistoryTypeText(type: string) {
  if (type === "approved") return "예약 승인";
  if (type === "rejected") return "예약 반려";
  if (type === "visitor_roster_request") return "제출 요청";
  return "기타";
}

const MOBILE_COMPANY_BREAK_MAP: Record<string, string> = {
  "시설운영사무국": "시설운영\n사무국",
  "프로그램운영사무국": "프로그램\n운영사무국",
  KOCCA: "KOCCA",
  빔스튜디오: "빔스튜디오",
  "스위트앤데이터": "스위트앤\n데이터",
  "레인보우컴퍼니": "레인보우\n컴퍼니",
  넥스트아트: "넥스트아트",
  브이피비에스: "브이\n피비에스",
  텍스타일디자인뱅크: "텍스타일\n디자인뱅크",
  이지뮤지컬컴퍼니: "이지뮤지컬\n컴퍼니",
  더웨이브스: "더웨이브스",
  댄스트럭트: "댄스트럭트",
  투어라이브: "투어라이브",
  메제웍스: "메제웍스",
  틴커: "틴커",
  엑셀릭스: "엑셀릭스",
  루북: "루북",
  트라이닷: "트라이닷",
};

function formatTwoLineBookingDate(date: string) {
  const match = String(date || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return date || "-";
  }

  return `${match[1]}년\n${match[2]}월${match[3]}일`;
}

function formatTwoLineTimeRange(startTime: string, endTime: string) {
  if (!startTime || !endTime) {
    return "-";
  }

  return `${startTime}-\n${endTime}`;
}

function formatMobileCompanyName(name: string) {
  const trimmed = String(name || "").trim();

  if (!trimmed) {
    return "-";
  }

  if (trimmed.includes("/")) {
    return trimmed.replace(/\//g, "\n");
  }

  if (MOBILE_COMPANY_BREAK_MAP[trimmed]) {
    return MOBILE_COMPANY_BREAK_MAP[trimmed];
  }

  if (trimmed.length <= 5) {
    return trimmed;
  }

  const midpoint = Math.ceil(trimmed.length / 2);
  return `${trimmed.slice(0, midpoint)}\n${trimmed.slice(midpoint)}`;
}

function renderEquipmentText(equipment: string[] | null) {
  return formatEquipmentSummary(equipment);
}

function renderExternalVisitorText(booking: AdminBooking) {
  return booking.hasExternalVisitors ? "있음" : "없음";
}

function renderVisitorRosterStatusText(booking: AdminBooking) {
  if (!booking.hasExternalVisitors) {
    return "-";
  }

  return booking.visitorRosterSubmitted ? "제출완료 / 검토 필요" : "미제출";
}

function timeToMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatMobilePhone(value: string) {
  const digits = String(value || "")
    .replace(/[^0-9]/g, "")
    .slice(0, 11);

  if (digits.length <= 3) return digits;
  if (digits.length <= 7) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

function createEmptyVisitorRosterRow(): AdminVisitorRosterRow {
  return {
    name: "",
    phone: "",
  };
}

function buildAdminVisitorRosterRows(entries: VisitorEntry[] = []) {
  const normalizedRows = entries.map((entry) => ({
    name: String(entry.name || "").trim(),
    phone: formatMobilePhone(entry.phone),
  }));

  return normalizedRows.length > 0
    ? normalizedRows
    : [createEmptyVisitorRosterRow()];
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function readJsonSafely(response: Response) {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export default function AdminPage() {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("resMgmt");

  const [adminName, setAdminName] = useState("");
  const [adminPhone1, setAdminPhone1] = useState("010");
  const [adminPhone2, setAdminPhone2] = useState("");
  const [adminPhone3, setAdminPhone3] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [isLoadingBookings, setIsLoadingBookings] = useState(false);
  const [bookingSearchForm, setBookingSearchForm] = useState<BookingSearchForm>(
    EMPTY_BOOKING_SEARCH_FORM
  );
  const [selectedBooking, setSelectedBooking] = useState<AdminBooking | null>(
    null
  );
  const [bookingForm, setBookingForm] =
    useState<BookingForm>(EMPTY_BOOKING_FORM);
  const [adminVisitorRosterRows, setAdminVisitorRosterRows] = useState<
    AdminVisitorRosterRow[]
  >([]);
  const [isSavingBooking, setIsSavingBooking] = useState(false);
  const [isDeletingBooking, setIsDeletingBooking] = useState(false);
  const [isSendingBookingMail, setIsSendingBookingMail] = useState(false);

  const [isManualBookingOpen, setIsManualBookingOpen] = useState(false);
  const [manualBookingForm, setManualBookingForm] = useState<ManualBookingForm>(
    EMPTY_MANUAL_BOOKING_FORM
  );
  const [manualVisitorRosterRows, setManualVisitorRosterRows] = useState<
    AdminVisitorRosterRow[]
  >([createEmptyVisitorRosterRow()]);
  const [isSavingManualBooking, setIsSavingManualBooking] = useState(false);

  const adminHeaderLabel = adminUser?.organization
    ? `${adminUser.organization} / ${adminUser.name}`
    : adminUser?.name ?? "";
  const adminUserId = adminUser?.id ?? null;

  const [users, setUsers] = useState<AdminProfile[]>([]);
  const [userSubTab, setUserSubTab] = useState<UserSubTab>("profiles");
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [selectedUserProfile, setSelectedUserProfile] =
    useState<AdminProfile | null>(null);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccountRow[]>([]);
  const [isLoadingAdminAccounts, setIsLoadingAdminAccounts] = useState(false);
  const [adminAccountForm, setAdminAccountForm] = useState<AdminAccountForm>(
    EMPTY_ADMIN_ACCOUNT_FORM
  );
  const [isSavingAdminAccount, setIsSavingAdminAccount] = useState(false);
  const [editingAdminAccountId, setEditingAdminAccountId] = useState<
    string | null
  >(null);
  const [isLoadingCompanies, setIsLoadingCompanies] = useState(false);

  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [configSubTab, setConfigSubTab] = useState<ConfigSubTab>("companies");
  const [newCompanyName, setNewCompanyName] = useState("");
  const [isAddingCompany, setIsAddingCompany] = useState(false);
  const [isSyncingHolidays, setIsSyncingHolidays] = useState(false);
  const [isLoadingConfig, setIsLoadingConfig] = useState(false);
  const [siteConfig, setSiteConfig] = useState<SiteConfigData | null>(null);

  const [selectedCompany, setSelectedCompany] = useState<CompanyRow | null>(
    null
  );
  const [companyForm, setCompanyForm] =
    useState<CompanyForm>(EMPTY_COMPANY_FORM);
  const [isSavingCompany, setIsSavingCompany] = useState(false);

  const [statsYear, setStatsYear] = useState(() => new Date().getFullYear());
  const [statsMonth, setStatsMonth] = useState(() => new Date().getMonth() + 1);
  const [statsData, setStatsData] = useState<MonthlyStatsData | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [statusBoardDate, setStatusBoardDate] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [statusBoardCategory, setStatusBoardCategory] =
    useState<StatusBoardCategory>("회의공간");
  const [statusBoardBookings, setStatusBoardBookings] = useState<
    StatusBoardBooking[]
  >([]);
  const [isLoadingStatusBoard, setIsLoadingStatusBoard] = useState(false);

  const handleLoadStatsEffect = useEffectEvent(() => {
    void loadStats();
  });

  const handleLoadStatusBoardEffect = useEffectEvent(() => {
    void loadStatusBoard();
  });

  function updateAdminHistory(
    nextTab: AdminTab,
    options?: {
      userSubTab?: UserSubTab;
      configSubTab?: ConfigSubTab;
      replace?: boolean;
    }
  ) {
    if (typeof window === "undefined") {
      return;
    }

    const nextUserSubTab = options?.userSubTab ?? userSubTab;
    const nextConfigSubTab = options?.configSubTab ?? configSubTab;
    const params = new URLSearchParams(window.location.search);

    params.set("tab", nextTab);

    if (nextTab === "userMgmt") {
      params.set("userTab", nextUserSubTab);
    } else {
      params.delete("userTab");
    }

    if (nextTab === "configMgmt") {
      params.set("configTab", nextConfigSubTab);
    } else {
      params.delete("configTab");
    }

    const nextSearch = params.toString();
    const nextUrl = nextSearch
      ? `${window.location.pathname}?${nextSearch}${window.location.hash}`
      : `${window.location.pathname}${window.location.hash}`;

    if (options?.replace) {
      window.history.replaceState(null, "", nextUrl);
    } else {
      window.history.pushState(null, "", nextUrl);
    }
  }

  function handleAdminTabChange(nextTab: AdminTab) {
    setActiveTab(nextTab);
    updateAdminHistory(nextTab);
  }

  function handleUserSubTabChange(nextSubTab: UserSubTab) {
    setUserSubTab(nextSubTab);
    updateAdminHistory("userMgmt", { userSubTab: nextSubTab });
  }

  function handleConfigSubTabChange(nextSubTab: ConfigSubTab) {
    setConfigSubTab(nextSubTab);
    updateAdminHistory("configMgmt", { configSubTab: nextSubTab });
  }

  useEffect(() => {
    const saved = sessionStorage.getItem("nc_admin");
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved) as AdminUser;
      setAdminUser(parsed);
    } catch {
      sessionStorage.removeItem("nc_admin");
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const syncStateFromUrl = () => {
      const nextState = parseAdminHistoryState(window.location.search);

      setActiveTab((prev) => (prev === nextState.tab ? prev : nextState.tab));
      setUserSubTab((prev) =>
        prev === nextState.userSubTab ? prev : nextState.userSubTab
      );
      setConfigSubTab((prev) =>
        prev === nextState.configSubTab ? prev : nextState.configSubTab
      );
    };

    syncStateFromUrl();

    const params = new URLSearchParams(window.location.search);
    const hasValidTab = isAdminTab(params.get("tab") || "");

    if (!hasValidTab) {
      const nextState = parseAdminHistoryState(window.location.search);
      const nextParams = new URLSearchParams(window.location.search);

      nextParams.set("tab", nextState.tab);
      const nextSearch = nextParams.toString();
      const nextUrl = `${window.location.pathname}?${nextSearch}${window.location.hash}`;

      window.history.replaceState(null, "", nextUrl);
    }

    const handlePopState = () => {
      syncStateFromUrl();
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  useEffect(() => {
    if (adminUser) {
      void loadSiteConfig();
    }
  }, [adminUser]);

  useEffect(() => {
    if (adminUser && activeTab === "configMgmt") {
      void loadConfigData();
    }
  }, [adminUser, activeTab]);

  useEffect(() => {
    if (adminUser && activeTab === "resMgmt") {
      void loadBookings();
    }
  }, [adminUser, activeTab]);

  useEffect(() => {
    if (adminUserId && activeTab === "userMgmt") {
      if (userSubTab === "profiles") {
        void loadUsers();
      } else {
        void loadAdminAccounts();
      }
    }
  }, [activeTab, adminUserId, userSubTab]);

  useEffect(() => {
    if (adminUser && activeTab === "statsMgmt") {
      handleLoadStatsEffect();
    }
  }, [activeTab, adminUser]);

  useEffect(() => {
    if (adminUser && activeTab === "statusBoard") {
      handleLoadStatusBoardEffect();
    }
  }, [activeTab, adminUser]);

  const siteFacilities = useMemo(
    () => siteConfig?.facilities ?? [],
    [siteConfig]
  );
  const facilityOptions = useMemo(
    () => sortFacilities(siteFacilities).map((facility) => facility.name),
    [siteFacilities]
  );
  const facilityGroups = useMemo(
    () =>
      buildFacilityGroups(
        siteConfig ?? {
          facilities: [],
          equipments: [],
        }
      ),
    [siteConfig]
  );
  const bookingEquipmentDefinitions = useMemo(
    () =>
      siteConfig
        ? getFacilityEquipmentDefinitionsByName(siteConfig, bookingForm.facility)
        : [],
    [bookingForm.facility, siteConfig]
  );
  const manualBookingEquipmentDefinitions = useMemo(
    () =>
      siteConfig
        ? getFacilityEquipmentDefinitionsByName(
            siteConfig,
            manualBookingForm.facility
          )
        : [],
    [manualBookingForm.facility, siteConfig]
  );
  const bookingSelectedFacilityConfig = useMemo(
    () =>
      siteFacilities.find((facility) => facility.name === bookingForm.facility) ??
      null,
    [bookingForm.facility, siteFacilities]
  );
  const manualSelectedFacilityConfig = useMemo(
    () =>
      siteFacilities.find(
        (facility) => facility.name === manualBookingForm.facility
      ) ?? null,
    [manualBookingForm.facility, siteFacilities]
  );
  const isBookingStudioEquipmentFacility =
    bookingSelectedFacilityConfig?.equipmentMode === "quantity";
  const isBookingOsFacility =
    bookingSelectedFacilityConfig?.equipmentMode === "single";
  const isManualStudioEquipmentFacility =
    manualSelectedFacilityConfig?.equipmentMode === "quantity";
  const isManualOsFacility =
    manualSelectedFacilityConfig?.equipmentMode === "single";
  const canManualBookingHaveExternalVisitors =
    manualSelectedFacilityConfig?.category !== "회의공간";

  const availableBookingEndHours = useMemo(() => {
    return END_HOURS.filter(
      (hour) => timeToMinutes(hour) > timeToMinutes(bookingForm.start_time)
    );
  }, [bookingForm.start_time]);

  useEffect(() => {
    if (
      selectedBooking &&
      !availableBookingEndHours.includes(bookingForm.end_time)
    ) {
      setBookingForm((prev) => ({
        ...prev,
        end_time: availableBookingEndHours[0] ?? "19:00",
      }));
    }
  }, [availableBookingEndHours, bookingForm.end_time, selectedBooking]);

  const availableManualEndHours = useMemo(() => {
    return END_HOURS.filter(
      (hour) => timeToMinutes(hour) > timeToMinutes(manualBookingForm.start_time)
    );
  }, [manualBookingForm.start_time]);

  useEffect(() => {
    if (
      isManualBookingOpen &&
      !availableManualEndHours.includes(manualBookingForm.end_time)
    ) {
      setManualBookingForm((prev) => ({
        ...prev,
        end_time: availableManualEndHours[0] ?? "19:00",
      }));
    }
  }, [
    availableManualEndHours,
    isManualBookingOpen,
    manualBookingForm.end_time,
  ]);

  useEffect(() => {
    if (facilityOptions.length === 0) {
      return;
    }

    if (!bookingForm.facility || !facilityOptions.includes(bookingForm.facility)) {
      setBookingForm((prev) => ({
        ...prev,
        facility: facilityOptions[0],
        equipment: [],
      }));
    }

    if (
      !manualBookingForm.facility ||
      !facilityOptions.includes(manualBookingForm.facility)
    ) {
      setManualBookingForm((prev) => ({
        ...prev,
        facility: facilityOptions[0],
        equipment: [],
      }));
    }
  }, [bookingForm.facility, facilityOptions, manualBookingForm.facility]);

  const statsYearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 5 }, (_, index) => currentYear - 2 + index);
  }, []);

  const statsProductionCount = useMemo(() => {
    return (
      statsData?.facilities.filter((facility) => facility.group === "제작지원시설")
        .length ?? 0
    );
  }, [statsData]);

  const statsMeetingCount = useMemo(() => {
    return (
      statsData?.facilities.filter((facility) => facility.group === "회의공간")
        .length ?? 0
    );
  }, [statsData]);

  const statsNonOperationalDaySet = useMemo(() => {
    return new Set(statsData?.nonOperationalDays ?? []);
  }, [statsData]);

  const bookingSearchFacilityOptions = useMemo(() => {
    return Array.from(
      new Set(bookings.map((booking) => booking.facility).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, "ko"));
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const companyKeyword = bookingSearchForm.company.trim().toLowerCase();

    return bookings.filter((booking) => {
      const bookingCompany = (
        booking.manual_company ??
        booking.company ??
        ""
      ).toLowerCase();

      if (
        bookingSearchForm.date &&
        booking.booking_date !== bookingSearchForm.date
      ) {
        return false;
      }

      if (
        bookingSearchForm.facility &&
        booking.facility !== bookingSearchForm.facility
      ) {
        return false;
      }

      if (companyKeyword && !bookingCompany.includes(companyKeyword)) {
        return false;
      }

      if (
        bookingSearchForm.status &&
        booking.status !== bookingSearchForm.status
      ) {
        return false;
      }

      return true;
    });
  }, [bookingSearchForm, bookings]);

  const statusBoardFacilities = useMemo(() => {
    if (statusBoardCategory === "회의공간") {
      return [...facilityGroups["회의공간"]];
    }

    return [
      ...facilityGroups["제작지원시설_스튜디오"],
      ...facilityGroups["제작지원시설_편집실"],
    ];
  }, [facilityGroups, statusBoardCategory]);


  function handlePhoneChange(
    value: string,
    maxLength: number,
    setter: (value: string) => void
  ) {
    const onlyNumbers = value.replace(/[^0-9]/g, "").slice(0, maxLength);
    setter(onlyNumbers);
  }

  async function loadStatusBoard(
    date = statusBoardDate,
    category: StatusBoardCategory = statusBoardCategory
  ) {
    if (!date) {
      alert("조회 날짜를 선택해 주세요.");
      return;
    }

    try {
      setIsLoadingStatusBoard(true);

      const categories = STATUS_BOARD_API_CATEGORIES[category];
      const visibleFacilities =
        category === "회의공간"
          ? facilityGroups["회의공간"]
          : [
              ...facilityGroups["제작지원시설_스튜디오"],
              ...facilityGroups["제작지원시설_편집실"],
            ];
      const responses = await Promise.all(
        categories.map((apiCategory) =>
          fetch(
            `/api/bookings?date=${encodeURIComponent(date)}&category=${encodeURIComponent(apiCategory)}`,
            { cache: "no-store" }
          )
        )
      );

      const results = await Promise.all(
        responses.map((response) => readJsonSafely(response))
      );

      for (let index = 0; index < responses.length; index += 1) {
        const response = responses[index];
        const result = results[index];

        if (!response.ok || !result?.success) {
          alert(result?.message || "현황판 데이터를 불러오지 못했습니다.");
          return;
        }
      }

      const mergedBookings = results
        .flatMap((result) => result?.bookings ?? [])
        .filter((booking) => visibleFacilities.includes(booking.facility))
        .sort((a, b) => {
          const startDiff =
            timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
          if (startDiff !== 0) return startDiff;
          return a.facility.localeCompare(b.facility, "ko");
        }) as StatusBoardBooking[];

      setStatusBoardBookings(mergedBookings);
    } catch (error) {
      console.error(error);
      alert("현황판 조회 중 오류가 발생했습니다.");
    } finally {
      setIsLoadingStatusBoard(false);
    }
  }

  function getStatusBoardBookingStartingAt(facility: string, slot: string) {
    const slotStart = slot.split("~")[0];

    return statusBoardBookings.find(
      (booking) =>
        booking.facility === facility && booking.startTime === slotStart
    );
  }

  function isStatusBoardCoveredByPreviousBooking(
    facility: string,
    slot: string
  ) {
    const slotStart = slot.split("~")[0];
    const current = timeToMinutes(slotStart);

    return statusBoardBookings.some((booking) => {
      if (booking.facility !== facility) return false;

      const bookingStart = timeToMinutes(booking.startTime);
      const bookingEnd = timeToMinutes(booking.endTime);

      return bookingStart < current && current < bookingEnd;
    });
  }

  function getStatusBoardRowSpan(booking: StatusBoardBooking) {
    return Math.max(
      1,
      (timeToMinutes(booking.endTime) - timeToMinutes(booking.startTime)) / 60
    );
  }

  async function handleAdminLogin() {
    if (!adminName.trim()) {
      alert("성함을 입력해 주세요.");
      return;
    }

    if (
      adminPhone1.length !== 3 ||
      adminPhone2.length !== 4 ||
      adminPhone3.length !== 4
    ) {
      alert("연락처 형식을 확인해 주세요.");
      return;
    }

    const phone = `${adminPhone1}-${adminPhone2}-${adminPhone3}`;

    try {
      setIsLoggingIn(true);

      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: adminName.trim(),
          phone,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "관리자 로그인에 실패했습니다.");
        return;
      }

      setAdminUser(result.admin);
      sessionStorage.setItem("nc_admin", JSON.stringify(result.admin));
      setAdminName("");
      setAdminPhone1("010");
      setAdminPhone2("");
      setAdminPhone3("");
    } catch (error) {
      console.error(error);
      alert("관리자 로그인 중 오류가 발생했습니다.");
    } finally {
      setIsLoggingIn(false);
    }
  }

  function handleLogout() {
    setAdminUser(null);
    sessionStorage.removeItem("nc_admin");
    setBookings([]);
    setUsers([]);
    setAdminAccounts([]);
    setSelectedBooking(null);
    setIsManualBookingOpen(false);
  }

  async function loadBookings() {
    const startedAt = Date.now();

    try {
      setIsLoadingBookings(true);
      await sleep(80);

      const response = await fetch("/api/admin/bookings", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "예약 목록을 불러오지 못했습니다.");
        return;
      }

      setBookings(result.bookings || []);
    } catch (error) {
      console.error(error);
      alert("예약 목록 조회 중 오류가 발생했습니다.");
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 800) {
        await sleep(800 - elapsed);
      }
      setIsLoadingBookings(false);
    }
  }

  async function loadUsers() {
    const startedAt = Date.now();

    try {
      setIsLoadingUsers(true);
      await sleep(80);

      const response = await fetch("/api/admin/users", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "이용자 목록을 불러오지 못했습니다.");
        return;
      }

      setUsers(result.users || []);
    } catch (error) {
      console.error(error);
      alert("이용자 목록 조회 중 오류가 발생했습니다.");
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 800) {
        await sleep(800 - elapsed);
      }
      setIsLoadingUsers(false);
    }
  }

  async function loadAdminAccounts() {
    try {
      setIsLoadingAdminAccounts(true);

      const response = await fetch("/api/admin/accounts", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "관리자 목록을 불러오지 못했습니다.");
        return;
      }

      const nextAdmins = result.admins || [];
      setAdminAccounts(nextAdmins);
      setAdminUser((prev) => {
        if (!prev) {
          return prev;
        }

        const matchedAdmin = nextAdmins.find(
          (admin: AdminAccountRow) => admin.id === prev.id
        );

        if (!matchedAdmin) {
          return prev;
        }

        const nextAdminUser = {
          ...prev,
          name: matchedAdmin.name,
          phone: matchedAdmin.phone,
          organization: matchedAdmin.organization || "",
        };

        if (
          nextAdminUser.name === prev.name &&
          nextAdminUser.phone === prev.phone &&
          (nextAdminUser.organization || "") === (prev.organization || "")
        ) {
          return prev;
        }

        sessionStorage.setItem("nc_admin", JSON.stringify(nextAdminUser));
        return nextAdminUser;
      });
    } catch (error) {
      console.error(error);
      alert("관리자 목록 조회 중 오류가 발생했습니다.");
    } finally {
      setIsLoadingAdminAccounts(false);
    }
  }

  function resetAdminAccountEditor() {
    setEditingAdminAccountId(null);
    setAdminAccountForm(EMPTY_ADMIN_ACCOUNT_FORM);
  }

  function startEditAdminAccount(admin: AdminAccountRow) {
    setEditingAdminAccountId(admin.id);
    setAdminAccountForm({
      name: admin.name,
      phone: admin.phone,
      organization: admin.organization,
      code: "",
    });
  }

  async function handleAddAdminAccount() {
    const name = adminAccountForm.name.trim();
    const phone = formatMobilePhone(adminAccountForm.phone);
    const organization = adminAccountForm.organization.trim();
    const code = adminAccountForm.code.trim();

    if (!name) {
      alert("관리자 이름을 입력해 주세요.");
      return;
    }

    if (!/^010-\d{4}-\d{4}$/.test(phone)) {
      alert("전화번호를 010-1234-5678 형식으로 입력해 주세요.");
      return;
    }

    if (!organization) {
      alert("소속을 입력해 주세요.");
      return;
    }

    if (!editingAdminAccountId && code !== ADMIN_REGISTRATION_CODE) {
      alert("관리자 등록 코드를 확인해 주세요.");
      return;
    }

    try {
      setIsSavingAdminAccount(true);

      const response = await fetch(
        editingAdminAccountId
          ? `/api/admin/accounts/${editingAdminAccountId}`
          : "/api/admin/accounts",
        {
          method: editingAdminAccountId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name,
            phone,
            organization,
            code,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(
          result.message ||
            (editingAdminAccountId
              ? "관리자 수정에 실패했습니다."
              : "관리자 등록에 실패했습니다.")
        );
        return;
      }

      alert(
        result.message ||
          (editingAdminAccountId
            ? "관리자 정보가 수정되었습니다."
            : "관리자가 등록되었습니다.")
      );
      resetAdminAccountEditor();
      await loadAdminAccounts();
    } catch (error) {
      console.error(error);
      alert(
        editingAdminAccountId
          ? "관리자 수정 중 오류가 발생했습니다."
          : "관리자 등록 중 오류가 발생했습니다."
      );
    } finally {
      setIsSavingAdminAccount(false);
    }
  }

  async function handleDeleteBooking() {
    if (!selectedBooking) return;
    if (!confirm("이 예약을 완전히 삭제하시겠습니까?")) return;

    try {
      setIsDeletingBooking(true);

      const response = await fetch(`/api/admin/bookings/${selectedBooking.id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "예약 삭제에 실패했습니다.");
        return;
      }

      alert(result.message || "예약이 삭제되었습니다.");
      setBookings((prev) =>
        prev.filter((booking) => booking.id !== selectedBooking.id)
      );
      closeBookingModal();
    } catch (error) {
      console.error(error);
      alert("예약 삭제 중 오류가 발생했습니다.");
    } finally {
      setIsDeletingBooking(false);
    }
  }

  async function handleDeleteAdminAccount(id: string) {
    if (!confirm("이 관리자를 삭제하시겠습니까?")) return;

    try {
      const response = await fetch(`/api/admin/accounts/${id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "관리자 삭제에 실패했습니다.");
        return;
      }

      alert(result.message || "관리자가 삭제되었습니다.");
      setAdminAccounts((prev) => prev.filter((admin) => admin.id !== id));

      if (editingAdminAccountId === id) {
        resetAdminAccountEditor();
      }
    } catch (error) {
      console.error(error);
      alert("관리자 삭제 중 오류가 발생했습니다.");
    }
  }

  async function loadCompanies() {
    try {
      setIsLoadingCompanies(true);

      const response = await fetch("/api/companies", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "업체 목록을 불러오지 못했습니다.");
        return;
      }

      setCompanies(result.companies || []);
    } catch (error) {
      console.error(error);
      alert("업체 목록 조회 중 오류가 발생했습니다.");
    } finally {
      setIsLoadingCompanies(false);
    }
  }

  async function handleDeleteUser(id: string) {
    if (!confirm("이 이용자를 삭제하시겠습니까?")) return;

    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "이용자 삭제에 실패했습니다.");
        return;
      }

      alert("이용자가 삭제되었습니다.");
      setUsers((prev) => prev.filter((user) => user.id !== id));

      if (selectedUserProfile?.id === id) {
        setSelectedUserProfile(null);
      }
    } catch (error) {
      console.error(error);
      alert("이용자 삭제 중 오류가 발생했습니다.");
    }
  }

  function openUserProfileModal(user: AdminProfile) {
    setSelectedUserProfile(user);
  }

  function closeUserProfileModal() {
    setSelectedUserProfile(null);
  }

  function openBookingModal(booking: AdminBooking) {
    setSelectedBooking(booking);
    setBookingForm({
      company: booking.manual_company ?? booking.company ?? "",
      name: booking.manual_name ?? booking.name ?? "",
      email: booking.manual_email ?? booking.email ?? "",
      facility: booking.facility ?? facilityOptions[0] ?? "",
      booking_date: booking.booking_date ?? "",
      start_time: booking.start_time ?? "09:00",
      end_time: booking.end_time ?? "10:00",
      people_count: String(booking.people_count ?? 1),
      purpose: booking.purpose ?? "",
      equipment: booking.equipment ?? [],
      status: booking.status ?? "승인대기",
      rejection_reason: "",
    });
    setAdminVisitorRosterRows(
      buildAdminVisitorRosterRows(booking.visitorRoster ?? [])
    );
  }

  function closeBookingModal() {
    setSelectedBooking(null);
    setBookingForm(EMPTY_BOOKING_FORM);
    setAdminVisitorRosterRows([]);
  }

  function openManualBookingModal() {
    setManualBookingForm({
      ...EMPTY_MANUAL_BOOKING_FORM,
      facility: facilityOptions[0] ?? "",
    });
    setIsManualBookingOpen(true);

    if (companies.length === 0 && !isLoadingCompanies) {
      void loadCompanies();
    }
  }

  function closeManualBookingModal() {
    setIsManualBookingOpen(false);
    setManualBookingForm(EMPTY_MANUAL_BOOKING_FORM);
    setManualVisitorRosterRows([createEmptyVisitorRosterRow()]);
  }

  function handleBookingFacilityChange(value: string) {
    setBookingForm((prev) => ({
      ...prev,
      facility: value,
      equipment: [],
    }));
  }

  function handleManualBookingFacilityChange(value: string) {
    const facilityCategory =
      siteFacilities.find((facility) => facility.name === value)?.category ??
      "회의공간";

    setManualBookingForm((prev) => ({
      ...prev,
      facility: value,
      equipment: [],
      hasExternalVisitors:
        facilityCategory === "회의공간" ? false : prev.hasExternalVisitors,
    }));

    if (facilityCategory === "회의공간") {
      setManualVisitorRosterRows([createEmptyVisitorRosterRow()]);
    }
  }

  function handleManualBookingCompanyChange(value: string) {
    setManualBookingForm((prev) => ({
      ...prev,
      company_selection: value,
      company:
        value && value !== MANUAL_COMPANY_OTHER_VALUE ? value : "",
    }));
  }

  function handleAdminVisitorRosterRowChange(
    index: number,
    field: keyof VisitorEntry,
    value: string
  ) {
    setAdminVisitorRosterRows((prev) =>
      prev.map((row, rowIndex) => {
        if (rowIndex !== index) {
          return row;
        }

        return {
          ...row,
          [field]:
            field === "phone" ? formatMobilePhone(value) : value,
        };
      })
    );
  }

  function addAdminVisitorRosterRow() {
    setAdminVisitorRosterRows((prev) => [
      ...prev,
      createEmptyVisitorRosterRow(),
    ]);
  }

  function removeAdminVisitorRosterRow(index: number) {
    setAdminVisitorRosterRows((prev) => {
      const next = prev.filter((_, rowIndex) => rowIndex !== index);
      return next.length > 0 ? next : [createEmptyVisitorRosterRow()];
    });
  }

  function handleManualVisitorRosterRowChange(
    index: number,
    field: keyof VisitorEntry,
    value: string
  ) {
    setManualVisitorRosterRows((prev) =>
      prev.map((row, rowIndex) => {
        if (rowIndex !== index) {
          return row;
        }

        return {
          ...row,
          [field]: field === "phone" ? formatMobilePhone(value) : value,
        };
      })
    );
  }

  function addManualVisitorRosterRow() {
    setManualVisitorRosterRows((prev) => [
      ...prev,
      createEmptyVisitorRosterRow(),
    ]);
  }

  function removeManualVisitorRosterRow(index: number) {
    setManualVisitorRosterRows((prev) => {
      const next = prev.filter((_, rowIndex) => rowIndex !== index);
      return next.length > 0 ? next : [createEmptyVisitorRosterRow()];
    });
  }

  async function handleDownloadVisitorRoster() {
    if (!selectedBooking) return;

    const rows = adminVisitorRosterRows
      .map((entry) => ({
        name: String(entry.name || "").trim(),
        phone: formatMobilePhone(entry.phone),
      }))
      .filter((entry) => entry.name && entry.phone);

    if (rows.length === 0) {
      alert("다운로드할 출입 명단이 없습니다.");
      return;
    }

    const XLSX = await import("xlsx");
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["시설", selectedBooking.facility],
      ["이용일자", selectedBooking.booking_date],
      ["업체명", selectedBooking.manual_company ?? selectedBooking.company],
      ["예약자명", selectedBooking.manual_name ?? selectedBooking.name],
      [],
      ["성함", "전화번호"],
      ...rows.map((entry) => [entry.name, entry.phone]),
    ]);

    sheet["!cols"] = [{ wch: 18 }, { wch: 22 }];
    XLSX.utils.book_append_sheet(workbook, sheet, "출입명단");

    const fileBuffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });
    const blob = new Blob([fileBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `출입명단_${selectedBooking.booking_date}_${selectedBooking.facility}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleSaveBooking() {
    if (!selectedBooking) return;

    if (!bookingForm.company.trim()) {
      alert("업체명을 입력해 주세요.");
      return;
    }

    if (!bookingForm.name.trim()) {
      alert("예약자명을 입력해 주세요.");
      return;
    }

    if (!bookingForm.email.trim()) {
      alert("이메일을 입력해 주세요.");
      return;
    }

    if (!bookingForm.booking_date) {
      alert("이용일자를 선택해 주세요.");
      return;
    }

    if (
      timeToMinutes(bookingForm.start_time) >= timeToMinutes(bookingForm.end_time)
    ) {
      alert("종료 시간은 시작 시간보다 뒤여야 합니다.");
      return;
    }

    if (!bookingForm.people_count || Number(bookingForm.people_count) < 1) {
      alert("인원수를 확인해 주세요.");
      return;
    }

    if (!bookingForm.purpose.trim()) {
      alert("이용목적을 입력해 주세요.");
      return;
    }

    const bookingEquipmentValidationMessage = validateEquipmentSelection(
      bookingForm.facility,
      bookingForm.equipment,
      {
        equipmentMode: bookingSelectedFacilityConfig?.equipmentMode ?? "none",
        equipmentDefinitions: bookingEquipmentDefinitions,
      }
    );

    if (bookingEquipmentValidationMessage) {
      alert(bookingEquipmentValidationMessage);
      return;
    }

    const hasIncompleteVisitorEntry = adminVisitorRosterRows.some(
      (entry) => Boolean(entry.name.trim()) !== Boolean(entry.phone.trim())
    );

    if (hasIncompleteVisitorEntry) {
      alert("출입 명단은 성함과 전화번호를 모두 입력해 주세요.");
      return;
    }

    const filledVisitorRoster = adminVisitorRosterRows
      .map((entry) => ({
        name: entry.name.trim(),
        phone: formatMobilePhone(entry.phone),
      }))
      .filter((entry) => entry.name && entry.phone);

    const hasInvalidVisitorPhone = filledVisitorRoster.some(
      (entry) => !/^010-\d{4}-\d{4}$/.test(entry.phone)
    );

    if (hasInvalidVisitorPhone) {
      alert("출입 명단 전화번호는 010-1234-5678 형식으로 입력해 주세요.");
      return;
    }

    if (
      selectedBooking.status !== "반려" &&
      bookingForm.status === "반려" &&
      !bookingForm.rejection_reason.trim()
    ) {
      alert("반려 처리 시 반려 사유를 입력해 주세요.");
      return;
    }

    try {
      setIsSavingBooking(true);

      const response = await fetch(`/api/admin/bookings/${selectedBooking.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "update",
          company: bookingForm.company.trim(),
          name: bookingForm.name.trim(),
          email: bookingForm.email.trim(),
          facility: bookingForm.facility,
          booking_date: bookingForm.booking_date,
          start_time: bookingForm.start_time,
            end_time: bookingForm.end_time,
            people_count: Number(bookingForm.people_count),
            purpose: bookingForm.purpose.trim(),
            equipment: bookingForm.equipment,
            visitorRoster: selectedBooking.hasExternalVisitors
              ? filledVisitorRoster
              : [],
            status: bookingForm.status,
            rejection_reason: bookingForm.rejection_reason.trim(),
          }),
        });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "예약 수정에 실패했습니다.");
        return;
      }

      alert(result.message || "예약이 수정되었습니다.");

      setBookings((prev) =>
        prev.map((item) => (item.id === selectedBooking.id ? result.booking : item))
      );

      closeBookingModal();
    } catch (error) {
      console.error(error);
      alert("예약 수정 중 오류가 발생했습니다.");
    } finally {
      setIsSavingBooking(false);
    }
  }

  async function handleSendBookingMail(
    mailType: "approved" | "rejected" | "visitor_roster_request"
  ) {
    if (!selectedBooking) return;

    const email = bookingForm.email.trim().toLowerCase();
    const filledVisitorRoster = adminVisitorRosterRows
      .map((entry) => ({
        name: entry.name.trim(),
        phone: formatMobilePhone(entry.phone),
      }))
      .filter((entry) => entry.name && entry.phone);

    if (!email) {
      alert("이메일이 없으면 메일을 발송할 수 없습니다.");
      return;
    }

    if (!isValidEmail(email)) {
      alert("이메일 형식을 확인해 주세요.");
      return;
    }

    if (mailType === "rejected" && !bookingForm.rejection_reason.trim()) {
      alert("반려 메일 발송 시 반려 사유를 입력해 주세요.");
      return;
    }

    try {
      setIsSendingBookingMail(true);

      const response = await fetch(`/api/admin/bookings/${selectedBooking.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "send_mail",
          mail_type: mailType,
          sender: adminUser?.name || "system",
          company: bookingForm.company.trim(),
          name: bookingForm.name.trim(),
          email,
          facility: bookingForm.facility,
          booking_date: bookingForm.booking_date,
          start_time: bookingForm.start_time,
          end_time: bookingForm.end_time,
          hasExternalVisitors: selectedBooking.hasExternalVisitors,
          visitorRosterSubmitted:
            selectedBooking.hasExternalVisitors && filledVisitorRoster.length > 0,
          rejection_reason: bookingForm.rejection_reason.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "메일 발송에 실패했습니다.");
        return;
      }

      alert(result.message || "메일을 발송했습니다.");

      const nextMailHistory = result.mailHistory || [];

      setSelectedBooking((prev) =>
        prev
          ? {
              ...prev,
              mailHistory: nextMailHistory,
            }
          : prev
      );
      setBookings((prev) =>
        prev.map((booking) =>
          booking.id === selectedBooking.id
            ? {
                ...booking,
                mailHistory: nextMailHistory,
              }
            : booking
        )
      );
    } catch (error) {
      console.error(error);
      alert("메일 발송 중 오류가 발생했습니다.");
    } finally {
      setIsSendingBookingMail(false);
    }
  }

  async function handleSaveManualBooking() {
    if (!manualBookingForm.company.trim()) {
      alert("업체명을 선택하거나 입력해 주세요.");
      return;
    }

    if (!manualBookingForm.name.trim()) {
      alert("예약자명을 입력해 주세요.");
      return;
    }

    const email = manualBookingForm.email.trim().toLowerCase();
    const phone = formatMobilePhone(manualBookingForm.phone);

    if (email && !isValidEmail(email)) {
      alert("이메일 형식을 확인해 주세요.");
      return;
    }

    if (phone && !/^010-\d{4}-\d{4}$/.test(phone)) {
      alert("연락처는 010-1234-5678 형식으로 입력해 주세요.");
      return;
    }

    if (!manualBookingForm.booking_date) {
      alert("이용일자를 선택해 주세요.");
      return;
    }

    if (
      timeToMinutes(manualBookingForm.start_time) >=
      timeToMinutes(manualBookingForm.end_time)
    ) {
      alert("종료 시간은 시작 시간보다 뒤여야 합니다.");
      return;
    }

    if (!manualBookingForm.people_count || Number(manualBookingForm.people_count) < 1) {
      alert("인원수를 확인해 주세요.");
      return;
    }

    const manualEquipmentValidationMessage = validateEquipmentSelection(
      manualBookingForm.facility,
      manualBookingForm.equipment,
      {
        equipmentMode: manualSelectedFacilityConfig?.equipmentMode ?? "none",
        equipmentDefinitions: manualBookingEquipmentDefinitions,
      }
    );

    if (manualEquipmentValidationMessage) {
      alert(manualEquipmentValidationMessage);
      return;
    }

    const hasIncompleteVisitorEntry = manualVisitorRosterRows.some(
      (entry) => Boolean(entry.name.trim()) !== Boolean(entry.phone.trim())
    );

    if (hasIncompleteVisitorEntry) {
      alert("출입 명단은 성함과 전화번호를 모두 입력해 주세요.");
      return;
    }

    const filledVisitorRoster = manualVisitorRosterRows
      .map((entry) => ({
        name: entry.name.trim(),
        phone: formatMobilePhone(entry.phone),
      }))
      .filter((entry) => entry.name && entry.phone);

    const hasInvalidVisitorPhone = filledVisitorRoster.some(
      (entry) => !/^010-\d{4}-\d{4}$/.test(entry.phone)
    );

    if (hasInvalidVisitorPhone) {
      alert("출입 명단 전화번호는 010-1234-5678 형식으로 입력해 주세요.");
      return;
    }

    try {
      setIsSavingManualBooking(true);

      const response = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          bookingDate: manualBookingForm.booking_date,
          space: manualBookingForm.facility,
          startTime: manualBookingForm.start_time,
          endTime: manualBookingForm.end_time,
          equipment: manualBookingForm.equipment,
          manualName: manualBookingForm.name.trim(),
          manualCompany: manualBookingForm.company.trim(),
          manualPhone: phone,
          manualEmail: email,
          memo: manualBookingForm.memo.trim(),
          adminId: adminUser?.id ?? null,
          hasExternalVisitors:
            canManualBookingHaveExternalVisitors &&
            manualBookingForm.hasExternalVisitors,
          visitorRoster:
            canManualBookingHaveExternalVisitors &&
            manualBookingForm.hasExternalVisitors
              ? filledVisitorRoster
              : [],

          company: manualBookingForm.company.trim(),
          name: manualBookingForm.name.trim(),
          email,
          facility: manualBookingForm.facility,
          booking_date: manualBookingForm.booking_date,
          start_time: manualBookingForm.start_time,
          end_time: manualBookingForm.end_time,
          people_count: Number(manualBookingForm.people_count),
          purpose: manualBookingForm.purpose.trim(),
        }),
      });

      const result = await readJsonSafely(response);

      if (!response.ok || !result?.success) {
        alert(result?.message || "수기 예약 등록에 실패했습니다.");
        return;
      }

      alert(result?.message || "수기 예약이 등록되었습니다.");
      closeManualBookingModal();
      await loadBookings();
    } catch (error) {
      console.error(error);
      alert("수기 예약 등록 중 오류가 발생했습니다.");
    } finally {
      setIsSavingManualBooking(false);
    }
  }

  async function loadConfigData() {
    try {
      setIsLoadingConfig(true);

      const [companyRes, holidayRes, siteConfigRes] = await Promise.all([
        fetch("/api/companies", { cache: "no-store" }),
        fetch("/api/holidays", { cache: "no-store" }),
        fetch("/api/site-config", { cache: "no-store" }),
      ]);

      const companyJson = await companyRes.json();
      const holidayJson = await holidayRes.json();
      const siteConfigJson = await readJsonSafely(siteConfigRes);

      if (companyRes.ok && companyJson.success) {
        setCompanies(companyJson.companies || []);
      }

      if (holidayRes.ok && holidayJson.success) {
        setHolidays(holidayJson.holidays || []);
      }

      if (siteConfigRes.ok && siteConfigJson?.success) {
        setSiteConfig({
          facilities: siteConfigJson.facilities ?? [],
          equipments: siteConfigJson.equipments ?? [],
        });
      }
    } catch (error) {
      console.error(error);
      alert("센터 설정 데이터를 불러오는 중 오류가 발생했습니다.");
    } finally {
      setIsLoadingConfig(false);
    }
  }

  async function loadSiteConfig() {
    try {
      const response = await fetch("/api/site-config", { cache: "no-store" });
      const result = await readJsonSafely(response);

      if (!response.ok || !result?.success) {
        return;
      }

      setSiteConfig({
        facilities: result.facilities ?? [],
        equipments: result.equipments ?? [],
      });
    } catch (error) {
      console.error(error);
    }
  }

  async function loadStats(targetYear = statsYear, targetMonth = statsMonth) {
    try {
      setIsLoadingStats(true);

      const response = await fetch(
        `/api/admin/stats?year=${targetYear}&month=${targetMonth}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const result = await readJsonSafely(response);

      if (!response.ok || !result?.success) {
        alert(result?.message || "통계 데이터를 불러오지 못했습니다.");
        return null;
      }

      setStatsData(result as MonthlyStatsData & { success: true });
      return result as MonthlyStatsData;
    } catch (error) {
      console.error(error);
      alert("통계 조회 중 오류가 발생했습니다.");
      return null;
    } finally {
      setIsLoadingStats(false);
    }
  }

  function openCompanyModal(company: CompanyRow) {
    setSelectedCompany(company);
    setCompanyForm({
      name: company.name ?? "",
      room_no: company.room_no ?? "",
      representative: company.representative ?? "",
      phone: company.phone ?? "",
      email: company.email ?? "",
      note: company.note ?? "",
    });
  }

  function closeCompanyModal() {
    setSelectedCompany(null);
    setCompanyForm(EMPTY_COMPANY_FORM);
  }

  async function handleAddCompany() {
    const name = newCompanyName.trim();

    if (!name) {
      alert("신규 기업명을 입력해 주세요.");
      return;
    }

    try {
      setIsAddingCompany(true);

      const response = await fetch("/api/companies", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "기업 추가에 실패했습니다.");
        return;
      }

      alert("기업이 추가되었습니다.");
      setNewCompanyName("");
      await loadConfigData();
    } catch (error) {
      console.error(error);
      alert("기업 추가 중 오류가 발생했습니다.");
    } finally {
      setIsAddingCompany(false);
    }
  }

  async function handleSaveCompany() {
    if (!selectedCompany) return;

    if (!companyForm.name.trim()) {
      alert("기업명을 입력해 주세요.");
      return;
    }

    try {
      setIsSavingCompany(true);

      const response = await fetch(`/api/companies/${selectedCompany.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "update",
          ...companyForm,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "기업 수정에 실패했습니다.");
        return;
      }

      alert("기업 정보가 저장되었습니다.");
      await loadConfigData();
      closeCompanyModal();
    } catch (error) {
      console.error(error);
      alert("기업 저장 중 오류가 발생했습니다.");
    } finally {
      setIsSavingCompany(false);
    }
  }

  async function handleMoveCompany(
    id: string,
    action: "moveUp" | "moveDown"
  ) {
    try {
      const response = await fetch(`/api/companies/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "순서 변경에 실패했습니다.");
        return;
      }

      await loadConfigData();
    } catch (error) {
      console.error(error);
      alert("순서 변경 중 오류가 발생했습니다.");
    }
  }

  async function handleDeleteCompany(id: string) {
    if (!confirm("이 기업을 삭제하시겠습니까?")) return;

    try {
      const response = await fetch(`/api/companies/${id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "기업 삭제에 실패했습니다.");
        return;
      }

      alert("기업이 삭제되었습니다.");
      await loadConfigData();

      if (selectedCompany?.id === id) {
        closeCompanyModal();
      }
    } catch (error) {
      console.error(error);
      alert("기업 삭제 중 오류가 발생했습니다.");
    }
  }

  async function handleHolidaySync() {
    try {
      setIsSyncingHolidays(true);

      const response = await fetch("/api/holidays/sync", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "공휴일 동기화에 실패했습니다.");
        return;
      }

      alert(
        `${result.message}\n\n반영 건수: ${result.count}건\n대상 연도: ${result.years.join(
          ", "
        )}`
      );

      await loadConfigData();
    } catch (error) {
      console.error(error);
      alert("공휴일 동기화 중 오류가 발생했습니다.");
    } finally {
      setIsSyncingHolidays(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f7f6] text-black">
      {!adminUser ? (
        <div className="flex min-h-screen items-center justify-center px-5">
          <div className="w-full max-w-[400px] rounded-2xl bg-white p-10 shadow-[0_10px_25px_rgba(0,0,0,0.1)]">
            <h1 className="mb-8 text-center text-xl font-bold text-black">
              센터 관리자 로그인
            </h1>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAdminLogin();
              }}
            >
            <div className="mb-4 text-left">
              <label className="mb-2 block text-sm font-bold text-black">
                성함
              </label>
              <input
                type="text"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
              />
            </div>

            <div className="mb-6 text-left">
              <label className="mb-2 block text-sm font-bold text-black">
                연락처
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={adminPhone1}
                  onChange={(e) =>
                    handlePhoneChange(e.target.value, 3, setAdminPhone1)
                  }
                  maxLength={3}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-black outline-none"
                />
                <span>-</span>
                <input
                  type="text"
                  value={adminPhone2}
                  onChange={(e) =>
                    handlePhoneChange(e.target.value, 4, setAdminPhone2)
                  }
                  maxLength={4}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-black outline-none"
                />
                <span>-</span>
                <input
                  type="text"
                  value={adminPhone3}
                  onChange={(e) =>
                    handlePhoneChange(e.target.value, 4, setAdminPhone3)
                  }
                  maxLength={4}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-black outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="mb-4 w-full cursor-pointer rounded-md bg-black py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoggingIn ? "로그인 중..." : "로그인"}
            </button>

            </form>

            <Link
              href="/"
              className="block text-center text-sm text-gray-700 underline-offset-2 hover:underline"
            >
              이용자 페이지로 돌아가기
            </Link>
          </div>
        </div>
      ) : (
        <>
          <header className="sticky top-0 z-50 bg-[#2c3e50] px-4 py-3 text-white md:flex md:h-[60px] md:items-center md:px-5 md:py-0">
            <div className="grid grid-cols-[repeat(3,max-content)_1fr_max-content] items-center gap-x-4 gap-y-1 md:hidden">
              <button
                onClick={() => handleAdminTabChange("resMgmt")}
                className={`border-b-[3px] px-0 py-1 text-sm font-medium transition ${
                  activeTab === "resMgmt"
                    ? "border-[#8e7cc3] text-white"
                    : "border-transparent text-white/80 hover:text-white"
                }`}
              >
                예약관리
              </button>
              <button
                onClick={() => handleAdminTabChange("configMgmt")}
                className={`border-b-[3px] px-0 py-1 text-sm font-medium transition ${
                  activeTab === "configMgmt"
                    ? "border-[#8e7cc3] text-white"
                    : "border-transparent text-white/80 hover:text-white"
                }`}
              >
                센터설정
              </button>
              <button
                onClick={() => handleAdminTabChange("statusBoard")}
                className={`border-b-[3px] px-0 py-1 text-sm font-medium transition ${
                  activeTab === "statusBoard"
                    ? "border-[#8e7cc3] text-white"
                    : "border-transparent text-white/80 hover:text-white"
                }`}
              >
                현황판
              </button>
              <span className="col-start-5 justify-self-end text-sm text-white">
                {adminHeaderLabel}
              </span>

              <button
                onClick={() => handleAdminTabChange("userMgmt")}
                className={`border-b-[3px] px-0 py-1 text-sm font-medium transition ${
                  activeTab === "userMgmt"
                    ? "border-[#8e7cc3] text-white"
                    : "border-transparent text-white/80 hover:text-white"
                }`}
              >
                회원관리
              </button>
              <button
                onClick={() => handleAdminTabChange("statsMgmt")}
                className={`border-b-[3px] px-0 py-1 text-sm font-medium transition ${
                  activeTab === "statsMgmt"
                    ? "border-[#8e7cc3] text-white"
                    : "border-transparent text-white/80 hover:text-white"
                }`}
              >
                통계관리
              </button>
              <button
                onClick={handleLogout}
                className="col-start-5 justify-self-end cursor-pointer rounded-md border border-white/70 px-3 py-1 text-sm font-medium text-white"
              >
                로그아웃
              </button>
            </div>

            <div className="hidden md:ml-2 md:flex md:gap-6">
              {[
                ["resMgmt", "예약관리"],
                ["statusBoard", "현황판"],
                ["userMgmt", "회원관리"],
                ["configMgmt", "센터설정"],
                ["statsMgmt", "통계관리"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => handleAdminTabChange(key as AdminTab)}
                  className={`border-b-[3px] px-0 py-[18px] text-sm font-medium transition ${
                    activeTab === key
                      ? "border-[#8e7cc3] text-white"
                      : "border-transparent text-white/80 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="hidden md:ml-auto md:flex md:items-center md:gap-3">
              <span className="text-sm text-white">{adminHeaderLabel}</span>
              <button
                onClick={handleLogout}
                className="cursor-pointer rounded-md border border-white/70 px-3 py-1.5 text-sm font-medium text-white"
              >
                로그아웃
              </button>
            </div>
          </header>

          <div className="mx-auto max-w-[1300px] p-[30px]">
            {activeTab === "resMgmt" && (
              <section>
                <div className="mb-4 flex flex-nowrap items-center justify-between gap-2">
                  <h2 className="m-0 whitespace-nowrap text-[17px] font-bold text-black md:text-xl">
                    예약 내역 관리
                  </h2>
                  <div className="flex flex-nowrap gap-1.5 md:gap-2">
                    <button
                      onClick={() => void loadBookings()}
                      disabled={isLoadingBookings}
                      className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-2.5 py-2 text-[12px] font-bold text-black disabled:cursor-not-allowed disabled:opacity-60 md:px-3 md:text-sm"
                    >
                      {isLoadingBookings ? "새로고침 중..." : "새로고침"}
                    </button>
                    <button
                      onClick={openManualBookingModal}
                      className="cursor-pointer whitespace-nowrap rounded-md bg-[#0d6efd] px-2.5 py-2 text-[12px] font-bold text-white md:px-3 md:text-sm"
                    >
                      <span className="md:hidden">신규예약등록</span>
                      <span className="hidden md:inline">+ 신규 예약 등록</span>
                    </button>
                  </div>
                </div>

                <div className="mb-5 rounded-xl bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
                  <div className="mb-4 grid gap-3 md:grid-cols-[160px_180px_minmax(0,1fr)_140px_auto]">
                    <input
                      type="date"
                      value={bookingSearchForm.date}
                      onChange={(e) =>
                        setBookingSearchForm((prev) => ({
                          ...prev,
                          date: e.target.value,
                        }))
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                    />
                    <select
                      value={bookingSearchForm.facility}
                      onChange={(e) =>
                        setBookingSearchForm((prev) => ({
                          ...prev,
                          facility: e.target.value,
                        }))
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                    >
                      <option value="">전체 시설</option>
                      {bookingSearchFacilityOptions.map((facility) => (
                        <option key={facility} value={facility}>
                          {facility}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="업체명 검색"
                      value={bookingSearchForm.company}
                      onChange={(e) =>
                        setBookingSearchForm((prev) => ({
                          ...prev,
                          company: e.target.value,
                        }))
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                    />
                    <select
                      value={bookingSearchForm.status}
                      onChange={(e) =>
                        setBookingSearchForm((prev) => ({
                          ...prev,
                          status: e.target.value,
                        }))
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                    >
                      <option value="">전체 상태</option>
                      <option value="승인대기">승인대기</option>
                      <option value="승인">승인</option>
                      <option value="이용완료">이용완료</option>
                      <option value="반려">반려</option>
                      <option value="취소">취소</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setBookingSearchForm(EMPTY_BOOKING_SEARCH_FORM)}
                      className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-black"
                    >
                      초기화
                    </button>
                  </div>

                  <div className="space-y-3 md:hidden">
                    {filteredBookings.length === 0 ? (
                      <div className="rounded-lg border border-gray-200 px-4 py-8 text-center text-sm text-black">
                        {isLoadingBookings
                          ? "불러오는 중..."
                          : bookings.length === 0
                            ? "예약 데이터가 없습니다."
                            : "검색 결과가 없습니다."}
                      </div>
                    ) : (
                      filteredBookings.map((booking) => (
                        <div
                          key={`mobile-${booking.id}`}
                          className="rounded-xl border border-gray-200 bg-white p-4 text-black"
                        >
                          <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-gray-500">
                                이용일자
                              </p>
                              <p className="mt-1 flex min-h-[42px] items-center justify-center whitespace-pre-line text-[13px] font-bold leading-5 break-keep">
                                {formatTwoLineBookingDate(booking.booking_date)}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-gray-500">
                                업체명
                              </p>
                              <p className="mt-1 flex min-h-[42px] items-center justify-center whitespace-pre-line text-[13px] font-bold leading-5 break-keep">
                                {formatMobileCompanyName(
                                  booking.manual_company ?? booking.company
                                )}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-gray-500">
                                시설
                              </p>
                              <p className="mt-1 flex min-h-[42px] items-center justify-center text-[13px] font-bold leading-5 break-keep">
                                {booking.facility}
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 grid grid-cols-4 items-end gap-2 text-center">
                            <div className="min-w-0">
                              <p className="whitespace-nowrap text-[11px] font-medium text-gray-500">
                                이용시간
                              </p>
                              <p className="mt-1 flex min-h-[42px] items-center justify-center whitespace-pre-line text-[12px] font-bold leading-5">
                                {formatTwoLineTimeRange(
                                  booking.start_time,
                                  booking.end_time
                                )}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <p className="whitespace-nowrap text-[11px] font-medium text-gray-500">
                                예약자
                              </p>
                              <p className="mt-1 flex min-h-[42px] items-center justify-center text-[13px] font-bold leading-5 break-keep">
                                {booking.manual_name ?? booking.name}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <p className="whitespace-nowrap text-[11px] font-medium text-gray-500">
                                상태
                              </p>
                              <div className="mt-1 flex min-h-[42px] items-center justify-center">
                                <span
                                className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${statusBadgeClass(
                                  booking.status
                                )}`}
                                >
                                  {booking.status}
                                </span>
                              </div>
                            </div>
                            <div className="flex min-h-[42px] items-center justify-center">
                              <div className="relative inline-flex">
                                <button
                                  onClick={() => openBookingModal(booking)}
                                  className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-2 py-1.5 text-[11px] font-bold text-black"
                                >
                                  상세
                                </button>
                                {booking.visitorRosterSubmitted && (
                                  <span className="absolute -right-0.5 -top-0.5 block h-2 w-2 rounded-full bg-red-500 ring-1 ring-white" />
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <table className="hidden w-full border-collapse text-sm md:table">
                    <thead>
                      <tr className="border-b border-gray-200 text-center text-black">
                        <th className="px-3 py-3">이용일자</th>
                        <th className="px-3 py-3">시간</th>
                        <th className="px-3 py-3">시설</th>
                        <th className="px-3 py-3">업체명</th>
                        <th className="px-3 py-3">예약자명</th>
                        <th className="px-3 py-3">상태</th>
                        <th className="px-3 py-3">상세</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.length === 0 ? (
                        <tr className="text-center text-black">
                          <td colSpan={7} className="px-3 py-8">
                            {isLoadingBookings
                              ? "불러오는 중..."
                              : bookings.length === 0
                                ? "예약 데이터가 없습니다."
                                : "검색 결과가 없습니다."}
                          </td>
                        </tr>
                      ) : (
                        filteredBookings.map((booking) => (
                          <tr
                            key={booking.id}
                            className="border-b border-gray-100 text-center text-black last:border-b-0 hover:bg-[#f1f0f7]"
                          >
                            <td className="px-3 py-3">{booking.booking_date}</td>
                            <td className="px-3 py-3">
                              {booking.start_time} - {booking.end_time}
                            </td>
                            <td className="px-3 py-3">{booking.facility}</td>
                            <td className="px-3 py-3">
                              {booking.manual_company ?? booking.company}
                            </td>
                            <td className="px-3 py-3">
                              {booking.manual_name ?? booking.name}
                            </td>
                            <td className="px-3 py-3">
                              <span
                                className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${statusBadgeClass(
                                  booking.status
                                )}`}
                              >
                                {booking.status}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <div className="relative inline-flex">
                                <button
                                  onClick={() => openBookingModal(booking)}
                                  className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-black"
                                >
                                  상세
                                </button>
                                {booking.visitorRosterSubmitted && (
                                  <span className="absolute -right-0.5 -top-0.5 block h-2 w-2 rounded-full bg-red-500 ring-1 ring-white" />
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === "statusBoard" && (
              <section>
                <div className="rounded-xl bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
                  <h2 className="hidden mb-4 text-xl font-bold text-black">
                    시설 이용 현황
                  </h2>
                  <h2 className="mb-4 text-xl font-bold text-black">
                    시설 이용 현황
                  </h2>

                  <div className="mb-4 hidden max-w-[500px] gap-2 md:flex">
                    <input
                      type="date"
                      value={statusBoardDate}
                      onChange={(e) => setStatusBoardDate(e.target.value)}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                    />
                    <select
                      value={statusBoardCategory}
                      onChange={(e) =>
                        setStatusBoardCategory(
                          e.target.value as StatusBoardCategory
                        )
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                    >
                      <option>회의공간</option>
                      <option>제작지원시설</option>
                    </select>
                    <button
                      onClick={() => void loadStatusBoard()}
                      disabled={isLoadingStatusBoard}
                      className="order-3 min-w-[75px] whitespace-nowrap cursor-pointer rounded-md bg-black px-3 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      조회
                    </button>
                  </div>

                  <div className="mb-4 grid gap-2 md:hidden">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        공간
                      </label>
                      <select
                        value={statusBoardCategory}
                        onChange={(e) =>
                          setStatusBoardCategory(
                            e.target.value as StatusBoardCategory
                          )
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                      >
                        <option>회의공간</option>
                        <option>제작지원시설</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-[minmax(0,1fr)_88px] items-end gap-2">
                      <div>
                        <label className="mb-2 block text-sm font-bold text-black">
                          일자
                        </label>
                        <input
                          type="date"
                          value={statusBoardDate}
                          onChange={(e) => setStatusBoardDate(e.target.value)}
                          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                        />
                      </div>
                      <button
                        onClick={() => void loadStatusBoard()}
                        disabled={isLoadingStatusBoard}
                        className="cursor-pointer whitespace-nowrap rounded-md bg-black px-3 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        조회
                      </button>
                    </div>
                  </div>

                  <div className="hidden rounded-lg border border-dashed border-gray-300 bg-gray-50 p-6 text-sm text-black">
                    현황판 영역
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
                    <table className="w-max min-w-full border-collapse text-center text-xs md:text-sm">
                      <thead>
                        <tr className="bg-[#2c3e50] text-white">
                          <th className="sticky left-0 z-20 min-w-[72px] border border-[#223344] bg-[#2c3e50] px-2 py-3 shadow-[1px_0_0_0_#223344] md:static md:min-w-[110px] md:px-3 md:shadow-none">
                            시간
                          </th>
                          {statusBoardFacilities.map((facility) => (
                            <th
                              key={facility}
                              className="min-w-[118px] border border-[#223344] px-2 py-3 break-keep md:min-w-[130px] md:px-3"
                            >
                              {facility}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {STATUS_BOARD_TIME_SLOTS.map((slot) => (
                          <tr key={slot}>
                            <td className="sticky left-0 z-10 border border-gray-200 bg-gray-50 px-2 py-2 font-bold text-black shadow-[1px_0_0_0_#e5e7eb] md:static md:px-3 md:shadow-none">
                              {slot}
                            </td>
                            {statusBoardFacilities.map((facility) => {
                              if (
                                isStatusBoardCoveredByPreviousBooking(
                                  facility,
                                  slot
                                )
                              ) {
                                return null;
                              }

                              const booking = getStatusBoardBookingStartingAt(
                                facility,
                                slot
                              );

                              if (booking) {
                                return (
                                  <td
                                    key={`${slot}-${facility}`}
                                    rowSpan={getStatusBoardRowSpan(booking)}
                                    className="border border-gray-200 bg-[#fff3bf] px-2 py-2 align-middle font-bold text-[#856404] break-keep md:px-3"
                                  >
                                    {booking.company}
                                  </td>
                                );
                              }

                               return (
                                 <td
                                   key={`${slot}-${facility}`}
                                   className="border border-gray-200 px-2 py-2 md:px-3"
                                 ></td>
                               );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {isLoadingStatusBoard && (
                    <p className="mt-3 text-sm text-gray-500">
                      현황판을 불러오는 중...
                    </p>
                  )}

                  {!isLoadingStatusBoard &&
                    statusBoardBookings.length === 0 && (
                      <p className="mt-3 text-sm text-gray-500">
                        선택한 날짜에 등록된 예약이 없습니다.
                      </p>
                    )}

                  <div className="mt-3 text-xs text-gray-500">
                    * 승인대기, 승인, 이용완료 예약이 시간표에 표시됩니다.
                  </div>
                </div>
              </section>
            )}

                        {activeTab === "userMgmt" && (
              <section>
                <div className="mb-5 flex flex-wrap gap-2">
                  {[
                    ["profiles", "이용자 관리"],
                    ["admins", "관리자 목록"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => handleUserSubTabChange(key as UserSubTab)}
                      className={`cursor-pointer rounded-full px-4 py-2 text-sm font-bold ${
                        userSubTab === key
                          ? "bg-[#8e7cc3] text-white"
                          : "border border-gray-300 bg-white text-black"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {userSubTab === "profiles" && (
                  <>
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="m-0 text-xl font-bold text-black">
                        이용자 관리
                      </h2>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => void loadUsers()}
                          disabled={isLoadingUsers}
                          className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isLoadingUsers ? "새로고침 중..." : "새로고침"}
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
                      <div className="space-y-3 md:hidden">
                        {users.length === 0 ? (
                          <div className="rounded-lg border border-gray-200 px-4 py-8 text-center text-sm text-black">
                            {isLoadingUsers
                              ? "불러오는 중..."
                              : "등록된 이용자가 없습니다."}
                          </div>
                        ) : (
                          users.map((user) => (
                            <div
                              key={`mobile-user-${user.id}`}
                              className="rounded-xl border border-gray-200 bg-white p-4 text-black"
                            >
                              <div className="grid grid-cols-[72px_minmax(0,1fr)_58px] items-end gap-2">
                                <div className="min-w-0">
                                  <p className="text-[11px] font-medium text-gray-500">
                                    성함
                                  </p>
                                  <p className="mt-1 text-[13px] font-bold leading-5 break-keep">
                                    {user.name}
                                  </p>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[11px] font-medium text-gray-500">
                                    기업명
                                  </p>
                                  <p className="mt-1 text-[12px] font-bold leading-5 break-keep">
                                    {user.company}
                                  </p>
                                </div>
                                <div className="flex items-end justify-end">
                                  <button
                                    onClick={() => openUserProfileModal(user)}
                                    className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-2 py-1.5 text-[11px] font-bold text-black"
                                  >
                                    상세
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="hidden overflow-x-auto md:block">
                        <table className="min-w-full border-collapse text-center text-sm">
                          <thead>
                            <tr className="border-b border-gray-200 text-black">
                              <th className="px-3 py-3">기업명</th>
                              <th className="px-3 py-3">성함</th>
                              <th className="px-3 py-3">이메일</th>
                              <th className="px-3 py-3">연락처</th>
                              <th className="px-3 py-3">가입일</th>
                              <th className="px-3 py-3">관리</th>
                            </tr>
                          </thead>
                          <tbody>
                            {users.length === 0 ? (
                              <tr className="text-black">
                                <td colSpan={6} className="px-3 py-8">
                                  {isLoadingUsers
                                    ? "불러오는 중..."
                                    : "등록된 이용자가 없습니다."}
                                </td>
                              </tr>
                            ) : (
                              users.map((user) => (
                                <tr
                                  key={user.id}
                                  className="border-b border-gray-100 text-black last:border-b-0"
                                >
                                  <td className="px-3 py-3 text-center">
                                    {user.company}
                                  </td>
                                  <td className="px-3 py-3 text-center">
                                    {user.name}
                                  </td>
                                  <td className="px-3 py-3 text-center">
                                    {user.email}
                                  </td>
                                  <td className="px-3 py-3 text-center">
                                    {user.phone}
                                  </td>
                                  <td className="px-3 py-3 text-center">
                                    {renderCreatedAtText(user.created_at)}
                                  </td>
                                  <td className="px-3 py-3 text-center">
                                    <button
                                      onClick={() =>
                                        void handleDeleteUser(user.id)
                                      }
                                      className="cursor-pointer whitespace-nowrap rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-500"
                                    >
                                      삭제
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}

                {userSubTab === "admins" && (
                  <div className="space-y-5">
                    <div className="rounded-xl bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
                      <div className="mb-4 flex items-center justify-between">
                        <h2 className="m-0 text-xl font-bold text-black">
                          {editingAdminAccountId ? "관리자 수정" : "관리자 등록"}
                        </h2>
                        {editingAdminAccountId && (
                          <button
                            onClick={resetAdminAccountEditor}
                            className="cursor-pointer rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-black"
                          >
                            수정 취소
                          </button>
                        )}
                      </div>

                      <div
                        className={`grid gap-3 ${
                          editingAdminAccountId
                            ? "md:grid-cols-[1fr_1fr_1fr_auto]"
                            : "md:grid-cols-[1fr_1fr_1fr_140px_auto]"
                        }`}
                      >
                        <input
                          type="text"
                          placeholder="이름"
                          value={adminAccountForm.name}
                          onChange={(e) =>
                            setAdminAccountForm((prev) => ({
                              ...prev,
                              name: e.target.value,
                            }))
                          }
                          className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                        />
                        <input
                          type="text"
                          placeholder="010-1234-5678"
                          value={adminAccountForm.phone}
                          onChange={(e) =>
                            setAdminAccountForm((prev) => ({
                              ...prev,
                              phone: formatMobilePhone(e.target.value),
                            }))
                          }
                          className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                        />
                        <input
                          type="text"
                          placeholder="소속"
                          value={adminAccountForm.organization}
                          onChange={(e) =>
                            setAdminAccountForm((prev) => ({
                              ...prev,
                              organization: e.target.value,
                            }))
                          }
                          className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                        />
                        {!editingAdminAccountId && (
                          <input
                            type="password"
                            placeholder="등록 코드"
                            value={adminAccountForm.code}
                            onChange={(e) =>
                              setAdminAccountForm((prev) => ({
                                ...prev,
                                code: e.target.value.replace(/[^0-9]/g, "").slice(0, 4),
                              }))
                            }
                            className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                          />
                        )}
                        <button
                          onClick={() => void handleAddAdminAccount()}
                          disabled={isSavingAdminAccount}
                          className="cursor-pointer whitespace-nowrap rounded-md bg-[#0d6efd] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isSavingAdminAccount
                            ? editingAdminAccountId
                              ? "수정 중..."
                              : "등록 중..."
                            : editingAdminAccountId
                              ? "관리자 수정"
                              : "관리자 등록"}
                        </button>
                      </div>

                    </div>

                    <div className="rounded-xl bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
                      <div className="mb-4 flex items-center justify-between">
                        <h2 className="m-0 text-xl font-bold text-black">
                          관리자 목록
                        </h2>
                        <button
                          onClick={() => void loadAdminAccounts()}
                          disabled={isLoadingAdminAccounts}
                          className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isLoadingAdminAccounts
                            ? "새로고침 중..."
                            : "새로고침"}
                        </button>
                      </div>

                      <div className="space-y-3 md:hidden">
                        {adminAccounts.length === 0 ? (
                          <div className="rounded-lg border border-gray-200 px-4 py-8 text-center text-sm text-black">
                            {isLoadingAdminAccounts
                              ? "불러오는 중..."
                              : "등록된 관리자가 없습니다."}
                          </div>
                        ) : (
                          adminAccounts.map((admin) => (
                            <div
                              key={`mobile-admin-${admin.id}`}
                              className="rounded-xl border border-gray-200 bg-white p-4 text-black"
                            >
                              <div className="grid grid-cols-[72px_minmax(0,1fr)_58px] gap-2">
                                <div className="min-w-0">
                                  <p className="text-[11px] font-medium text-gray-500">
                                    이름
                                  </p>
                                  <p className="mt-1 text-sm font-bold leading-5 break-keep">
                                    {admin.name}
                                  </p>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[11px] font-medium text-gray-500">
                                    전화번호
                                  </p>
                                  <p className="mt-1 text-sm font-bold leading-5 whitespace-nowrap">
                                    {admin.phone}
                                  </p>
                                </div>
                                <div className="flex items-end justify-end">
                                  <button
                                    onClick={() => startEditAdminAccount(admin)}
                                    className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-black"
                                  >
                                    수정
                                  </button>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[11px] font-medium text-gray-500">
                                    소속
                                  </p>
                                  <p className="mt-1 text-sm font-bold leading-5 break-keep">
                                    {admin.organization || "-"}
                                  </p>
                                </div>
                                <div className="col-start-3 flex items-end justify-end">
                                  <button
                                    onClick={() =>
                                      void handleDeleteAdminAccount(admin.id)
                                    }
                                    className="cursor-pointer whitespace-nowrap rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-500"
                                  >
                                    삭제
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="hidden overflow-x-auto md:block">
                        <table className="min-w-full border-collapse text-center text-sm">
                          <thead>
                            <tr className="border-b border-gray-200 text-black">
                              <th className="px-3 py-3">이름</th>
                              <th className="px-3 py-3">전화번호</th>
                              <th className="px-3 py-3">소속</th>
                              <th className="px-3 py-3">관리</th>
                            </tr>
                          </thead>
                          <tbody>
                            {adminAccounts.length === 0 ? (
                              <tr className="text-black">
                                <td colSpan={4} className="px-3 py-8">
                                  {isLoadingAdminAccounts
                                    ? "불러오는 중..."
                                    : "등록된 관리자가 없습니다."}
                                </td>
                              </tr>
                            ) : (
                              adminAccounts.map((admin) => (
                                <tr
                                  key={admin.id}
                                  className="border-b border-gray-100 text-black last:border-b-0"
                                >
                                  <td className="px-3 py-3">{admin.name}</td>
                                  <td className="px-3 py-3">{admin.phone}</td>
                                  <td className="px-3 py-3">
                                    {admin.organization || "-"}
                                  </td>
                                  <td className="px-3 py-3">
                                    <div className="flex items-center justify-center gap-2">
                                      <button
                                        onClick={() => startEditAdminAccount(admin)}
                                        className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-black"
                                      >
                                        수정
                                      </button>
                                      <button
                                        onClick={() =>
                                          void handleDeleteAdminAccount(admin.id)
                                        }
                                        className="cursor-pointer whitespace-nowrap rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-500"
                                      >
                                        삭제
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

                        {activeTab === "configMgmt" && (
              <section>
                <div className="mb-5 flex flex-wrap gap-2">
                  {[
                    ["companies", "등록기업 관리"],
                    ["holidays", "공휴일 연동 관리"],
                    ["facilities", "시설관리"],
                    ["equipments", "장비관리"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() =>
                        handleConfigSubTabChange(key as ConfigSubTab)
                      }
                      className={`cursor-pointer rounded-full px-4 py-2 text-sm font-bold ${
                        configSubTab === key
                          ? "bg-[#8e7cc3] text-white"
                          : "border border-gray-300 bg-white text-black"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {configSubTab === "companies" && (
                  <div className="rounded-xl bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold text-black">
                          등록기업 관리
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                          기업 추가, 정렬, 상세 정보 편집을 한 곳에서 관리합니다.
                        </p>
                      </div>
                    </div>

                    <div className="mb-5 grid w-full gap-3 sm:grid-cols-[minmax(0,1fr)_112px]">
                      <input
                        type="text"
                        placeholder="신규 기업명"
                        value={newCompanyName}
                        onChange={(e) => setNewCompanyName(e.target.value)}
                        className="w-full rounded-md border border-gray-300 px-4 py-3 text-base text-black outline-none"
                      />
                      <button
                        onClick={handleAddCompany}
                        disabled={isAddingCompany}
                        className="w-full cursor-pointer whitespace-nowrap rounded-md bg-[#0d6efd] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isAddingCompany ? "추가 중..." : "기업 추가"}
                      </button>
                    </div>

                    <div className="space-y-3 md:hidden">
                      {companies.length === 0 ? (
                        <div className="rounded-lg border border-gray-200 px-4 py-8 text-center text-sm text-black">
                          등록된 기업이 없습니다.
                        </div>
                      ) : (
                        companies.map((company, index) => (
                            <div
                              key={`mobile-company-${company.id}`}
                              className="rounded-xl border border-gray-200 bg-white p-4 text-black"
                            >
                              <div className="grid grid-cols-[56px_minmax(0,1fr)] gap-2">
                                <div className="row-span-2 flex items-center justify-center">
                                  <div className="text-center">
                                    <p className="text-[11px] font-medium text-gray-500">
                                      번호
                                    </p>
                                    <p className="mt-1 text-sm font-bold">
                                      {index + 1}
                                    </p>
                                  </div>
                                </div>
                                <div className="grid grid-cols-[58px_minmax(0,1fr)] gap-2">
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-medium text-gray-500">
                                      호수
                                    </p>
                                    <p className="mt-1 text-sm font-bold leading-5">
                                      {company.room_no || "-"}
                                    </p>
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-medium text-gray-500">
                                      기업명
                                    </p>
                                    <p className="mt-1 text-[13px] font-bold leading-5 break-keep">
                                      {company.name}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                  <button
                                    onClick={() =>
                                      handleMoveCompany(company.id, "moveUp")
                                    }
                                    className="cursor-pointer rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-bold text-black"
                                  >
                                    ▲
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleMoveCompany(company.id, "moveDown")
                                    }
                                    className="cursor-pointer rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-bold text-black"
                                  >
                                    ▼
                                  </button>
                                  <button
                                    onClick={() => openCompanyModal(company)}
                                    className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-black"
                                  >
                                    상세
                                  </button>
                                  <button
                                    onClick={() => handleDeleteCompany(company.id)}
                                    className="cursor-pointer whitespace-nowrap rounded-md border border-red-300 bg-white px-2.5 py-1.5 text-xs font-bold text-red-500"
                                  >
                                    삭제
                                  </button>
                                </div>
                              </div>
                            </div>
                        ))
                      )}
                    </div>

                    <div className="hidden overflow-hidden rounded-lg border border-gray-200 md:block">
                      <div className="overflow-x-auto">
                        <table className="min-w-full border-collapse text-sm">
                          <thead className="bg-gray-50">
                            <tr className="border-b border-gray-200 text-center text-black">
                              <th className="px-3 py-3">번호</th>
                              <th className="px-3 py-3">호수</th>
                              <th className="px-3 py-3">기업명</th>
                              <th className="px-3 py-3">대표자</th>
                              <th className="px-3 py-3">연락처</th>
                              <th className="px-3 py-3">이메일</th>
                              <th className="px-3 py-3">관리</th>
                            </tr>
                          </thead>
                          <tbody>
                            {companies.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={7}
                                  className="px-3 py-8 text-center text-black"
                                >
                                  등록된 기업이 없습니다.
                                </td>
                              </tr>
                            ) : (
                              companies.map((company, index) => (
                                <tr
                                  key={company.id}
                                  className="cursor-pointer border-b border-gray-100 text-black last:border-b-0 hover:bg-[#f1f0f7]"
                                  onClick={() => openCompanyModal(company)}
                                >
                                  <td className="px-3 py-3 text-center font-bold">
                                    {index + 1}
                                  </td>
                                  <td className="px-3 py-3 text-center">
                                    {company.room_no || "-"}
                                  </td>
                                  <td className="px-3 py-3">{company.name}</td>
                                  <td className="px-3 py-3 text-center">
                                    {company.representative || "-"}
                                  </td>
                                  <td className="px-3 py-3 text-center">
                                    {company.phone || "-"}
                                  </td>
                                  <td className="px-3 py-3 text-center">
                                    {company.email || "-"}
                                  </td>
                                  <td
                                    className="px-3 py-3"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="flex justify-center gap-1">
                                      <button
                                        onClick={() => openCompanyModal(company)}
                                        className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-bold text-black"
                                      >
                                        상세
                                      </button>
                                      <button
                                        onClick={() =>
                                          handleMoveCompany(company.id, "moveUp")
                                        }
                                        className="cursor-pointer rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-bold text-black"
                                      >
                                        ▲
                                      </button>
                                      <button
                                        onClick={() =>
                                          handleMoveCompany(company.id, "moveDown")
                                        }
                                        className="cursor-pointer rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-bold text-black"
                                      >
                                        ▼
                                      </button>
                                      <button
                                        onClick={() =>
                                          handleDeleteCompany(company.id)
                                        }
                                        className="cursor-pointer whitespace-nowrap rounded-md border border-red-300 bg-white px-2 py-1 text-xs font-bold text-red-500"
                                      >
                                        삭제
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {configSubTab === "holidays" && (
                  <div className="rounded-xl bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold text-black">
                          공휴일 연동 관리
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                          최신 공휴일을 동기화하고 현재 반영된 휴관일 목록을 확인합니다.
                        </p>
                      </div>

                      <button
                        onClick={handleHolidaySync}
                        disabled={isSyncingHolidays}
                        className="min-w-[140px] whitespace-nowrap cursor-pointer rounded-md bg-[#8e7cc3] px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSyncingHolidays
                          ? "공휴일 동기화 중..."
                          : "공휴일 동기화"}
                      </button>
                    </div>

                    <div className="overflow-hidden rounded-lg border border-gray-200">
                      <div className="overflow-x-auto">
                        <table className="min-w-full border-collapse text-sm">
                          <thead className="bg-gray-50">
                            <tr className="border-b border-gray-200 text-center text-black">
                              <th className="px-3 py-3">날짜</th>
                              <th className="px-3 py-3">명칭</th>
                            </tr>
                          </thead>
                          <tbody>
                            {holidays.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={2}
                                  className="px-3 py-8 text-center text-black"
                                >
                                  연동된 공휴일이 없습니다.
                                </td>
                              </tr>
                            ) : (
                              holidays.map((holiday) => (
                                <tr
                                  key={holiday.id}
                                  className="border-b border-gray-100 text-black last:border-b-0"
                                >
                                  <td className="px-3 py-3 text-center font-medium">
                                    {holiday.holiday_date}
                                  </td>
                                  <td className="px-3 py-3">{holiday.name}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {isLoadingConfig && (
                      <p className="mt-3 text-sm text-black">
                        설정 정보를 불러오는 중...
                      </p>
                    )}
                  </div>
                )}

                {configSubTab === "facilities" && (
                  <AdminSiteConfigEditor
                    mode="facilities"
                    initialConfig={siteConfig}
                    onConfigSaved={setSiteConfig}
                  />
                )}

                {configSubTab === "equipments" && (
                  <AdminSiteConfigEditor
                    mode="equipments"
                    initialConfig={siteConfig}
                    onConfigSaved={setSiteConfig}
                  />
                )}
              </section>
            )}

            {activeTab === "statsMgmt" && (
              <section className="min-w-0 overflow-x-hidden">
                <div className="mx-auto w-full max-w-[1120px] overflow-hidden rounded-[20px] bg-white p-6 shadow-[0_10px_30px_rgba(0,0,0,0.08)]">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="m-0 text-[28px] font-bold tracking-[-0.02em] text-black">
                      월별 통계
                    </h2>

                    <div className="grid w-full grid-cols-[92px_minmax(0,1fr)_92px] items-center gap-2 md:flex md:w-auto md:flex-wrap">
                      <select
                        value={statsYear}
                        onChange={(e) => setStatsYear(Number(e.target.value))}
                        className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-black outline-none md:w-[92px]"
                      >
                        {statsYearOptions.map((year) => (
                          <option key={year} value={year}>
                            {year}년
                          </option>
                        ))}
                      </select>
                      <select
                        value={statsMonth}
                        onChange={(e) => setStatsMonth(Number(e.target.value))}
                        className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-black outline-none md:w-[76px]"
                      >
                        {Array.from({ length: 12 }, (_, index) => index + 1).map(
                          (month) => (
                            <option key={month} value={month}>
                              {month}월
                            </option>
                          )
                        )}
                      </select>
                      <button
                        onClick={() => void loadStats()}
                        disabled={isLoadingStats}
                        className="h-10 w-full cursor-pointer rounded-md bg-[#1f2937] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60 md:min-w-[62px] md:w-auto"
                      >
                        {isLoadingStats ? "조회 중..." : "조회"}
                      </button>
                    </div>
                  </div>

                  <div className="mb-5 space-y-1 pr-6 text-[11px] text-gray-500 md:pr-0 md:text-xs">
                    <div className="whitespace-nowrap">
                      * 이용 집계 기준 : 승인/이용완료 건. (승인대기/반려/취소는 제외)
                    </div>
                    <div>
                      * 운영일 기준 : 평일 (주말 및 공휴일 미운영)
                    </div>
                  </div>

                  {isLoadingStats ? (
                    <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-6 text-sm text-black">
                      통계 데이터를 불러오는 중...
                    </div>
                  ) : statsData ? (
                    <div className="grid min-w-0 gap-6">
                      <div className="min-w-0">
                        <div className="mb-2 text-sm font-bold text-black">
                          1) 이용률(시설별, 일 기준)
                        </div>
                        <div className="w-full max-w-full overflow-x-auto rounded-md border border-gray-300 bg-white">
                          <table className="w-max min-w-full border-collapse text-center text-[12px] leading-tight text-black">
                            <colgroup>
                              <col className="w-[92px]" />
                              <col className="w-[154px]" />
                              <col className="w-[72px]" />
                              <col className="w-[72px]" />
                              <col className="w-[76px]" />
                              <col className="w-[92px]" />
                              <col className="w-[92px]" />
                            </colgroup>
                            <thead className="bg-gray-50">
                              <tr className="border-b border-gray-300 text-black">
                                <th className="whitespace-nowrap border-r border-gray-200 px-2 py-2">
                                  시설구분
                                </th>
                                <th className="whitespace-nowrap border-r border-gray-200 px-2 py-2">
                                  시설명
                                </th>
                                <th className="whitespace-nowrap border-r border-gray-200 px-2 py-2">
                                  운영일
                                </th>
                                <th className="whitespace-nowrap border-r border-gray-200 px-2 py-2">
                                  이용일
                                </th>
                                <th className="whitespace-nowrap border-r border-gray-200 px-2 py-2">
                                  이용률
                                </th>
                                <th className="whitespace-nowrap border-r border-gray-200 px-2 py-2">
                                  총 이용건수
                                </th>
                                <th className="whitespace-nowrap px-2 py-2">
                                  총 이용인원
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {statsData.utilizationByFacility.map((row, index) => (
                                <tr
                                  key={`${row.group}-${row.name}`}
                                  className="border-b border-gray-200 text-black last:border-b-0"
                                >
                                  {index === 0 && statsProductionCount > 0 && (
                                    <td
                                      rowSpan={statsProductionCount}
                                      className="whitespace-nowrap border-r border-gray-200 px-2 py-2 font-bold"
                                    >
                                      제작지원시설
                                    </td>
                                  )}
                                  {index === statsProductionCount &&
                                    statsMeetingCount > 0 && (
                                      <td
                                        rowSpan={statsMeetingCount}
                                        className="whitespace-nowrap border-r border-gray-200 px-2 py-2 font-bold"
                                      >
                                        회의공간
                                      </td>
                                    )}
                                  <td className="whitespace-nowrap border-r border-gray-200 px-2 py-2 font-bold">
                                    {row.name}
                                  </td>
                                  <td className="whitespace-nowrap border-r border-gray-200 px-2 py-2">
                                    {row.operationalDays}
                                  </td>
                                  <td className="whitespace-nowrap border-r border-gray-200 px-2 py-2">
                                    {row.usedDays}
                                  </td>
                                  <td className="whitespace-nowrap border-r border-gray-200 px-2 py-2 font-bold">
                                    {row.rate}%
                                  </td>
                                  <td className="whitespace-nowrap border-r border-gray-200 px-2 py-2 font-bold">
                                    {row.totalBookings}
                                  </td>
                                  <td className="whitespace-nowrap px-2 py-2 font-bold">
                                    {row.totalPeople}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="mb-2 text-sm font-bold text-black">
                          2) 주차별 시설 이용건수 / 이용인원
                        </div>
                        <div className="w-full max-w-full overflow-x-auto rounded-md border border-gray-300 bg-white">
                          <table className="w-max min-w-full border-collapse text-center text-[12px] leading-tight text-black">
                            <colgroup>
                              <col className="w-[86px]" />
                              <col className="w-[136px]" />
                              {statsData.weeks.map((week) => (
                                <Fragment key={`weekly-colgroup-${week.index}`}>
                                  <col className="w-[60px]" />
                                  <col className="w-[60px]" />
                                </Fragment>
                              ))}
                            </colgroup>
                            <thead className="bg-gray-50">
                              <tr className="border-b border-gray-300 text-black">
                                <th
                                  rowSpan={2}
                                  className="whitespace-nowrap border-r border-gray-200 px-2 py-2"
                                >
                                  시설구분
                                </th>
                                <th
                                  rowSpan={2}
                                  className="whitespace-nowrap border-r border-gray-200 px-2 py-2"
                                >
                                  시설명
                                </th>
                                {statsData.weeks.map((week) => (
                                  <th
                                    key={week.index}
                                    colSpan={2}
                                    className="whitespace-nowrap border-r border-gray-200 px-2 py-2 last:border-r-0"
                                  >
                                    {week.label}
                                  </th>
                                ))}
                              </tr>
                              <tr className="border-b border-gray-300 text-black">
                                {statsData.weeks.map((week) => (
                                  <Fragment key={`weekly-sub-${week.index}`}>
                                    <th className="whitespace-nowrap border-r border-gray-200 px-2 py-2">
                                      이용건수
                                    </th>
                                    <th className="whitespace-nowrap border-r border-gray-200 px-2 py-2 last:border-r-0">
                                      이용인원
                                    </th>
                                  </Fragment>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {statsData.weeklyByFacility.map((facility, index) => (
                                <tr
                                  key={`${facility.group}-${facility.name}`}
                                  className="border-b border-gray-200 text-black last:border-b-0"
                                >
                                  {index === 0 && statsProductionCount > 0 && (
                                    <td
                                      rowSpan={statsProductionCount}
                                      className="whitespace-nowrap border-r border-gray-200 px-2 py-2 font-bold"
                                    >
                                      제작지원시설
                                    </td>
                                  )}
                                  {index === statsProductionCount &&
                                    statsMeetingCount > 0 && (
                                      <td
                                        rowSpan={statsMeetingCount}
                                        className="whitespace-nowrap border-r border-gray-200 px-2 py-2 font-bold"
                                      >
                                        회의공간
                                      </td>
                                    )}
                                  <td className="whitespace-nowrap border-r border-gray-200 px-2 py-2 font-bold">
                                    {facility.name}
                                  </td>
                                  {facility.weekly.map((cell, weekIndex) => (
                                    <Fragment
                                      key={`${facility.name}-week-${weekIndex + 1}`}
                                    >
                                      <td className="whitespace-nowrap border-r border-gray-200 px-2 py-2">
                                        {cell.bookings}
                                      </td>
                                      <td className="whitespace-nowrap border-r border-gray-200 px-2 py-2 last:border-r-0">
                                        {cell.people}
                                      </td>
                                    </Fragment>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="mb-2 text-sm font-bold text-black">
                          3) 일별 이용건수(시설별)
                        </div>
                        <div className="mb-2 text-[11px] text-gray-500">
                          좌우 스크롤로 이동할 수 있습니다.
                        </div>
                        <div className="w-full max-w-full overflow-x-auto overflow-y-hidden rounded-md border border-gray-300 bg-white [scrollbar-gutter:stable]">
                          <table className="w-max min-w-full border-collapse text-center text-[12px] leading-tight text-black">
                            <thead className="bg-gray-50">
                              <tr className="border-b border-gray-300 text-black">
                                <th className="w-[104px] min-w-[104px] whitespace-nowrap border-r border-gray-300 bg-gray-50 px-2 py-2">
                                  시설구분
                                </th>
                                <th className="w-[148px] min-w-[148px] whitespace-nowrap border-r border-gray-300 bg-gray-50 px-2 py-2">
                                  시설명
                                </th>
                                {Array.from(
                                  { length: statsData.daysInMonth },
                                  (_, index) => index + 1
                                ).map((day) => (
                                  <th
                                    key={day}
                                    className={`w-[46px] min-w-[46px] whitespace-nowrap border-r border-gray-200 px-2 py-2 last:border-r-0 ${
                                      statsNonOperationalDaySet.has(day)
                                        ? "bg-[#f7cfcf]"
                                        : "bg-gray-50"
                                    }`}
                                  >
                                    {day}일
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {statsData.facilities.map((facility, index) => (
                                <tr
                                  key={`${facility.group}-${facility.name}`}
                                  className="border-b border-gray-200 text-black last:border-b-0"
                                >
                                  {index === 0 && statsProductionCount > 0 && (
                                    <td
                                      rowSpan={statsProductionCount}
                                      className="w-[104px] min-w-[104px] whitespace-nowrap border-r border-gray-300 bg-white px-2 py-2 font-bold"
                                    >
                                      제작지원시설
                                    </td>
                                  )}
                                  {index === statsProductionCount &&
                                    statsMeetingCount > 0 && (
                                      <td
                                        rowSpan={statsMeetingCount}
                                        className="w-[104px] min-w-[104px] whitespace-nowrap border-r border-gray-300 bg-white px-2 py-2 font-bold"
                                      >
                                        회의공간
                                      </td>
                                    )}
                                  <td className="w-[148px] min-w-[148px] whitespace-nowrap border-r border-gray-300 bg-white px-2 py-2 font-bold">
                                    {facility.name}
                                  </td>
                                  {(statsData.counts[index] ?? []).map(
                                    (count, dayIndex) => (
                                      <td
                                        key={`${facility.name}-${dayIndex + 1}`}
                                        className={`w-[46px] min-w-[46px] whitespace-nowrap border-r border-gray-200 px-2 py-2 last:border-r-0 ${
                                          statsNonOperationalDaySet.has(dayIndex + 1)
                                            ? "bg-[#f7cfcf]"
                                            : ""
                                        }`}
                                      >
                                        {count}
                                      </td>
                                    )
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-6 text-sm text-black">
                      조회된 통계 데이터가 없습니다.
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>

          {selectedUserProfile && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 px-4">
              <div className="w-full max-w-[420px] rounded-2xl bg-white p-6 shadow-[0_10px_25px_rgba(0,0,0,0.18)]">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-black">이용자 상세정보</h3>
                  <button
                    onClick={closeUserProfileModal}
                    className="cursor-pointer text-xl font-bold text-gray-700"
                  >
                    ×
                  </button>
                </div>

                <div className="space-y-3 text-black">
                  {[
                    ["성함", selectedUserProfile.name],
                    ["기업명", selectedUserProfile.company],
                    ["이메일", selectedUserProfile.email],
                    ["연락처", selectedUserProfile.phone],
                    ["가입일", renderCreatedAtText(selectedUserProfile.created_at)],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-gray-200 px-4 py-3">
                      <p className="text-xs font-medium text-gray-500">{label}</p>
                      <p className="mt-1 text-sm font-bold break-all">{value}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex justify-end gap-2">
                  <button
                    onClick={() => void handleDeleteUser(selectedUserProfile.id)}
                    className="cursor-pointer rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-500"
                  >
                    삭제
                  </button>
                  <button
                    onClick={closeUserProfileModal}
                    className="cursor-pointer rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-black"
                  >
                    닫기
                  </button>
                </div>
              </div>
            </div>
          )}

          {selectedCompany && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 px-4">
              <div className="w-full max-w-[560px] rounded-2xl bg-white p-6 shadow-[0_10px_25px_rgba(0,0,0,0.18)]">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-black">기업 상세정보</h3>
                  <button
                    onClick={closeCompanyModal}
                    className="cursor-pointer text-xl font-bold text-gray-700"
                  >
                    ×
                  </button>
                </div>

                <div className="grid gap-3">
                  <div>
                    <label className="mb-2 block text-sm font-bold text-black">
                      기업명
                    </label>
                    <input
                      type="text"
                      value={companyForm.name}
                      onChange={(e) =>
                        setCompanyForm((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                    />
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        호수
                      </label>
                      <input
                        type="text"
                        value={companyForm.room_no}
                        onChange={(e) =>
                          setCompanyForm((prev) => ({
                            ...prev,
                            room_no: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        대표자
                      </label>
                      <input
                        type="text"
                        value={companyForm.representative}
                        onChange={(e) =>
                          setCompanyForm((prev) => ({
                            ...prev,
                            representative: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        연락처
                      </label>
                      <input
                        type="text"
                        value={companyForm.phone}
                        onChange={(e) =>
                          setCompanyForm((prev) => ({
                            ...prev,
                            phone: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        이메일
                      </label>
                      <input
                        type="email"
                        value={companyForm.email}
                        onChange={(e) =>
                          setCompanyForm((prev) => ({
                            ...prev,
                            email: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold text-black">
                      비고
                    </label>
                    <textarea
                      value={companyForm.note}
                      onChange={(e) =>
                        setCompanyForm((prev) => ({
                          ...prev,
                          note: e.target.value,
                        }))
                      }
                      rows={4}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                    />
                  </div>
                </div>

                <div className="mt-5 flex justify-end gap-2">
                  <button
                    onClick={closeCompanyModal}
                    className="cursor-pointer rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-black"
                  >
                    닫기
                  </button>
                      <button
                        onClick={handleSaveCompany}
                        disabled={isSavingCompany}
                        className="cursor-pointer rounded-md bg-[#8e7cc3] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSavingCompany ? "저장 중..." : "저장"}
                      </button>
                </div>
              </div>
            </div>
          )}

          {isManualBookingOpen && (
            <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/35 px-4">
              <div className="max-h-[90vh] w-full max-w-[760px] overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_10px_25px_rgba(0,0,0,0.18)]">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-black">수기 예약 등록</h3>
                  <button
                    onClick={closeManualBookingModal}
                    className="cursor-pointer text-xl font-bold text-gray-700"
                  >
                    ×
                  </button>
                </div>

                <div className="mb-4 rounded-md bg-blue-50 px-3 py-3 text-sm text-blue-800">
                  수기 예약은 중복 예약이 아닌 경우 <b>승인</b> 상태로
                  등록되며, 이메일이 있으면 승인 안내 메일도 함께 발송됩니다.
                </div>

                <div className="grid gap-3">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        업체명
                      </label>
                      <div className="grid gap-2">
                        <select
                          value={manualBookingForm.company_selection}
                          onChange={(e) =>
                            handleManualBookingCompanyChange(e.target.value)
                          }
                          disabled={isLoadingCompanies}
                          className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none disabled:cursor-not-allowed disabled:bg-gray-100"
                        >
                          <option value="">
                            {isLoadingCompanies
                              ? "업체 목록 불러오는 중..."
                              : "업체를 선택해 주세요."}
                          </option>
                          {companies.map((company) => (
                            <option key={company.id} value={company.name}>
                              {company.name}
                            </option>
                          ))}
                          <option value={MANUAL_COMPANY_OTHER_VALUE}>
                            기타
                          </option>
                        </select>

                        {manualBookingForm.company_selection ===
                          MANUAL_COMPANY_OTHER_VALUE && (
                          <input
                            type="text"
                            value={manualBookingForm.company}
                            onChange={(e) =>
                              setManualBookingForm((prev) => ({
                                ...prev,
                                company: e.target.value,
                              }))
                            }
                            placeholder="업체명을 직접 입력해 주세요."
                            className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                          />
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        예약자명
                      </label>
                      <input
                        type="text"
                        value={manualBookingForm.name}
                        onChange={(e) =>
                          setManualBookingForm((prev) => ({
                            ...prev,
                            name: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        이메일
                      </label>
                      <input
                        type="email"
                        value={manualBookingForm.email}
                        onChange={(e) =>
                          setManualBookingForm((prev) => ({
                            ...prev,
                            email: e.target.value,
                          }))
                        }
                        inputMode="email"
                        placeholder="example@company.com"
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        연락처
                      </label>
                      <input
                        type="tel"
                        value={manualBookingForm.phone}
                        onChange={(e) =>
                          setManualBookingForm((prev) => ({
                            ...prev,
                            phone: formatMobilePhone(e.target.value),
                          }))
                        }
                        inputMode="numeric"
                        placeholder="010-1234-5678"
                        maxLength={13}
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        이용일자
                      </label>
                      <input
                        type="date"
                        value={manualBookingForm.booking_date}
                        onChange={(e) =>
                          setManualBookingForm((prev) => ({
                            ...prev,
                            booking_date: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        시설
                      </label>
                      <select
                        value={manualBookingForm.facility}
                        onChange={(e) =>
                          handleManualBookingFacilityChange(e.target.value)
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      >
                        {facilityOptions.map((facility) => (
                          <option key={facility} value={facility}>
                            {facility}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        시작
                      </label>
                      <select
                        value={manualBookingForm.start_time}
                        onChange={(e) =>
                          setManualBookingForm((prev) => ({
                            ...prev,
                            start_time: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      >
                        {START_HOURS.map((hour) => (
                          <option key={hour} value={hour}>
                            {hour}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        종료
                      </label>
                      <select
                        value={manualBookingForm.end_time}
                        onChange={(e) =>
                          setManualBookingForm((prev) => ({
                            ...prev,
                            end_time: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      >
                        {availableManualEndHours.map((hour) => (
                          <option key={hour} value={hour}>
                            {hour}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        인원수
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={manualBookingForm.people_count}
                        onChange={(e) =>
                          setManualBookingForm((prev) => ({
                            ...prev,
                            people_count: e.target.value.replace(/[^0-9]/g, ""),
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                  </div>

                  {manualBookingEquipmentDefinitions.length > 0 && (
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        {isManualOsFacility ? "운영체제 선택" : "장비 선택"}
                      </label>

                      <div className="max-h-60 overflow-y-auto rounded-md border border-gray-300 bg-white">
                        <EquipmentSelector
                          definitions={manualBookingEquipmentDefinitions}
                          selected={manualBookingForm.equipment}
                          onChange={(next) =>
                            setManualBookingForm((prev) => ({
                              ...prev,
                              equipment: next,
                            }))
                          }
                          inputName="admin-manual-equipment"
                        />
                      </div>

                      {isManualStudioEquipmentFacility && (
                        <p className="mt-2 text-xs text-black">
                          * &apos;시설 내 장비 미사용&apos; 선택 시
                          &nbsp;&apos;외부 개인 장비 반입&apos; 외 다른 장비는 함께
                          선택할 수 없습니다.
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="mb-2 block text-sm font-bold text-black">
                      이용목적
                    </label>
                    <input
                      type="text"
                      value={manualBookingForm.purpose}
                      onChange={(e) =>
                        setManualBookingForm((prev) => ({
                          ...prev,
                          purpose: e.target.value,
                        }))
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold text-black">
                      관리자 메모
                    </label>
                    <textarea
                      value={manualBookingForm.memo}
                      onChange={(e) =>
                        setManualBookingForm((prev) => ({
                          ...prev,
                          memo: e.target.value,
                        }))
                      }
                      rows={4}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                    />
                  </div>

                  {canManualBookingHaveExternalVisitors && (
                    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                      <label className="flex items-center gap-2 text-sm font-bold text-black">
                        <input
                          type="checkbox"
                          checked={manualBookingForm.hasExternalVisitors}
                          onChange={(e) =>
                            setManualBookingForm((prev) => ({
                              ...prev,
                              hasExternalVisitors: e.target.checked,
                            }))
                          }
                        />
                        외부 출입 인원이 있습니다.
                      </label>
                      <p className="mt-2 text-xs text-gray-500">
                        체크한 경우 출입 명단을 함께 등록할 수 있습니다. 일부만
                        입력된 행은 저장되지 않습니다.
                      </p>

                      {manualBookingForm.hasExternalVisitors && (
                        <div className="mt-4 space-y-3">
                          {manualVisitorRosterRows.map((entry, index) => (
                            <div
                              key={`manual-visitor-${index}`}
                              className="grid gap-2 rounded-xl border border-gray-200 bg-white p-3 md:grid-cols-[1fr_1fr_auto]"
                            >
                              <div>
                                <label className="mb-2 block text-sm font-bold text-black">
                                  성함
                                </label>
                                <input
                                  type="text"
                                  value={entry.name}
                                  onChange={(e) =>
                                    handleManualVisitorRosterRowChange(
                                      index,
                                      "name",
                                      e.target.value
                                    )
                                  }
                                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-2 block text-sm font-bold text-black">
                                  전화번호
                                </label>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  placeholder="010-0000-0000"
                                  value={entry.phone}
                                  onChange={(e) =>
                                    handleManualVisitorRosterRowChange(
                                      index,
                                      "phone",
                                      e.target.value
                                    )
                                  }
                                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                                />
                              </div>
                              <div className="flex items-end justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeManualVisitorRosterRow(index)
                                  }
                                  className="cursor-pointer rounded-md border border-red-300 px-3 py-2 text-sm font-bold text-red-500"
                                >
                                  삭제
                                </button>
                              </div>
                            </div>
                          ))}

                          <button
                            type="button"
                            onClick={addManualVisitorRosterRow}
                            className="cursor-pointer rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-black"
                          >
                            인원 추가하기
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex justify-end gap-2">
                  <button
                    onClick={closeManualBookingModal}
                    className="cursor-pointer rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-black"
                  >
                    닫기
                  </button>
                  <button
                    onClick={() => void handleSaveManualBooking()}
                    disabled={isSavingManualBooking}
                    className="cursor-pointer rounded-md bg-[#0d6efd] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSavingManualBooking ? "등록 중..." : "등록하기"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {selectedBooking && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/35 px-4">
              <div className="max-h-[90vh] w-full max-w-[760px] overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_10px_25px_rgba(0,0,0,0.18)]">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-black">예약 상세 / 수정</h3>
                  <button
                    onClick={closeBookingModal}
                    className="cursor-pointer text-xl font-bold text-gray-700"
                  >
                    ×
                  </button>
                </div>

                <div className="grid gap-3">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        업체명
                      </label>
                      <input
                        type="text"
                        value={bookingForm.company}
                        onChange={(e) =>
                          setBookingForm((prev) => ({
                            ...prev,
                            company: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        예약자명
                      </label>
                      <input
                        type="text"
                        value={bookingForm.name}
                        onChange={(e) =>
                          setBookingForm((prev) => ({
                            ...prev,
                            name: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold text-black">
                      이메일
                    </label>
                    <input
                      type="email"
                      value={bookingForm.email}
                      onChange={(e) =>
                        setBookingForm((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                    />
                  </div>

                  {selectedBooking.mailHistory &&
                    selectedBooking.mailHistory.length > 0 && (
                      <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-3 text-sm text-black">
                        <div className="mb-2 font-bold text-black">메일 발송 이력</div>
                        <div className="max-w-full overflow-hidden rounded-md border border-gray-200 bg-white">
                          <table className="w-full table-fixed border-collapse text-left text-[9px] leading-tight text-black md:text-xs">
                            <colgroup>
                              <col className="w-[32%]" />
                              <col className="w-[15%]" />
                              <col className="w-[19%]" />
                              <col className="w-[34%]" />
                            </colgroup>
                            <thead className="bg-gray-100">
                              <tr>
                                <th className="border-b border-gray-200 px-1.5 py-2 font-bold md:px-3">
                                  수신자
                                </th>
                                <th className="border-b border-gray-200 px-1.5 py-2 font-bold md:px-3">
                                  발송자
                                </th>
                                <th className="border-b border-gray-200 px-1.5 py-2 font-bold md:px-3">
                                  발송내역
                                </th>
                                <th className="border-b border-gray-200 px-1.5 py-2 font-bold md:px-3">
                                  발송시간
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {selectedBooking.mailHistory.map((history) => (
                                <tr key={history.id} className="border-b border-gray-100 last:border-b-0">
                                  <td className="break-all px-1.5 py-2 align-top md:px-3">
                                    {history.recipient}
                                  </td>
                                  <td className="break-all px-1.5 py-2 align-top md:px-3">
                                    {history.sender}
                                  </td>
                                  <td className="break-keep px-1.5 py-2 align-top md:px-3">
                                    {renderMailHistoryTypeText(history.type)}
                                  </td>
                                  <td className="break-words px-1.5 py-2 align-top md:px-3">
                                    {renderMailSentAtText(history.sentAt)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                  {selectedBooking.status !== "승인대기" &&
                    selectedBooking.status !== "취소" && (
                    <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-3 text-sm text-black">
                      <div className="mb-3 font-bold text-black">메일 발송</div>

                      {selectedBooking.status === "반려" ? (
                        <button
                          type="button"
                          onClick={() => void handleSendBookingMail("rejected")}
                          disabled={isSendingBookingMail}
                          className="w-full cursor-pointer rounded-md border border-pink-300 bg-white px-4 py-2 text-sm font-bold text-pink-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isSendingBookingMail ? "발송 중..." : "반려 메일 발송"}
                        </button>
                      ) : (
                        <div
                          className={`grid gap-2 ${
                            selectedBooking.hasExternalVisitors
                              ? "md:grid-cols-2"
                              : "grid-cols-1"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => void handleSendBookingMail("approved")}
                            disabled={isSendingBookingMail}
                            className="w-full cursor-pointer rounded-md border border-[#8e7cc3] bg-white px-4 py-2 text-sm font-bold text-[#8e7cc3] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isSendingBookingMail ? "발송 중..." : "승인 메일 발송"}
                          </button>

                          {selectedBooking.hasExternalVisitors && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleSendBookingMail("visitor_roster_request")
                              }
                              disabled={isSendingBookingMail}
                              className="w-full cursor-pointer rounded-md border border-blue-300 bg-white px-4 py-2 text-sm font-bold text-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {isSendingBookingMail
                                ? "발송 중..."
                                : "외부 출입 명단 제출 요청 메일 발송"}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        이용일자
                      </label>
                      <input
                        type="date"
                        value={bookingForm.booking_date}
                        onChange={(e) =>
                          setBookingForm((prev) => ({
                            ...prev,
                            booking_date: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        시설
                      </label>
                      <select
                        value={bookingForm.facility}
                        onChange={(e) =>
                          handleBookingFacilityChange(e.target.value)
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      >
                        {facilityOptions.map((facility) => (
                          <option key={facility} value={facility}>
                            {facility}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        시작
                      </label>
                      <select
                        value={bookingForm.start_time}
                        onChange={(e) =>
                          setBookingForm((prev) => ({
                            ...prev,
                            start_time: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      >
                        {START_HOURS.map((hour) => (
                          <option key={hour} value={hour}>
                            {hour}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        종료
                      </label>
                      <select
                        value={bookingForm.end_time}
                        onChange={(e) =>
                          setBookingForm((prev) => ({
                            ...prev,
                            end_time: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      >
                        {availableBookingEndHours.map((hour) => (
                          <option key={hour} value={hour}>
                            {hour}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        인원수
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={bookingForm.people_count}
                        onChange={(e) =>
                          setBookingForm((prev) => ({
                            ...prev,
                            people_count: e.target.value.replace(/[^0-9]/g, ""),
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                  </div>

                  {bookingEquipmentDefinitions.length > 0 && (
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        {isBookingOsFacility ? "운영체제 선택" : "장비 선택"}
                      </label>

                      <div className="max-h-60 overflow-y-auto rounded-md border border-gray-300 bg-white">
                        <EquipmentSelector
                          definitions={bookingEquipmentDefinitions}
                          selected={bookingForm.equipment}
                          onChange={(next) =>
                            setBookingForm((prev) => ({
                              ...prev,
                              equipment: next,
                            }))
                          }
                          inputName="admin-booking-equipment"
                        />
                      </div>

                      {isBookingStudioEquipmentFacility && (
                        <p className="mt-2 text-xs text-black">
                          * &apos;시설 내 장비 미사용&apos; 선택 시
                          &nbsp;&apos;외부 개인 장비 반입&apos; 외 다른 장비는 함께
                          선택할 수 없습니다.
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="mb-2 block text-sm font-bold text-black">
                      이용목적
                    </label>
                    <input
                      type="text"
                      value={bookingForm.purpose}
                      onChange={(e) =>
                        setBookingForm((prev) => ({
                          ...prev,
                          purpose: e.target.value,
                        }))
                      }
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                    />
                  </div>

                  <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        상태
                      </label>
                      <select
                        value={bookingForm.status}
                        onChange={(e) =>
                          setBookingForm((prev) => ({
                            ...prev,
                            status: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      >
                        <option value="승인대기">승인대기</option>
                        <option value="승인">승인</option>
                        <option value="이용완료">이용완료</option>
                        <option value="반려">반려</option>
                        <option value="취소">취소</option>
                      </select>
                    </div>

                    <div>
                      <span
                        className={`inline-flex rounded-full px-3 py-2 text-xs font-bold ${statusBadgeClass(
                          bookingForm.status
                        )}`}
                      >
                        {bookingForm.status}
                      </span>
                    </div>
                  </div>

                  {bookingForm.status === "반려" && (
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        반려 사유
                      </label>
                      <textarea
                        value={bookingForm.rejection_reason}
                        onChange={(e) =>
                          setBookingForm((prev) => ({
                            ...prev,
                            rejection_reason: e.target.value,
                          }))
                        }
                        rows={4}
                        placeholder="반려 사유를 입력해 주세요. 메일 본문에 포함됩니다."
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                      />
                    </div>
                  )}

                  <div className="rounded-md bg-gray-50 px-3 py-3 text-sm text-black">
                    요청일시: {renderCreatedAtText(selectedBooking.created_at)}
                  </div>

                  <div className="rounded-md bg-gray-50 px-3 py-3 text-sm text-black">
                    장비: {renderEquipmentText(selectedBooking.equipment)}
                  </div>

                  <div className="rounded-md bg-gray-50 px-3 py-3 text-sm text-black">
                    외부 출입 인원: {renderExternalVisitorText(selectedBooking)}
                  </div>

                  <div className="rounded-md bg-gray-50 px-3 py-3 text-sm text-black">
                    출입 명단 상태: {renderVisitorRosterStatusText(selectedBooking)}
                  </div>

                  {selectedBooking.hasExternalVisitors && (
                    <div className="rounded-md bg-gray-50 px-3 py-3 text-sm text-black">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="font-bold text-black">출입 명단</div>
                        <button
                          type="button"
                          onClick={() => void handleDownloadVisitorRoster()}
                          className="cursor-pointer rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-black"
                        >
                          명단 다운로드
                        </button>
                      </div>

                      <div className="space-y-3">
                        {adminVisitorRosterRows.map((entry, index) => (
                          <div
                            key={`${selectedBooking.id}-visitor-${index}`}
                            className="grid gap-2 rounded-xl border border-gray-200 bg-white p-3 md:grid-cols-[1fr_1fr_auto]"
                          >
                            <div>
                              <label className="mb-2 block text-sm font-bold text-black">
                                성함
                              </label>
                              <input
                                type="text"
                                value={entry.name}
                                disabled={isSavingBooking}
                                onChange={(e) =>
                                  handleAdminVisitorRosterRowChange(
                                    index,
                                    "name",
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none disabled:cursor-not-allowed disabled:opacity-60"
                              />
                            </div>
                            <div>
                              <label className="mb-2 block text-sm font-bold text-black">
                                전화번호
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                placeholder="010-0000-0000"
                                value={entry.phone}
                                disabled={isSavingBooking}
                                onChange={(e) =>
                                  handleAdminVisitorRosterRowChange(
                                    index,
                                    "phone",
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none disabled:cursor-not-allowed disabled:opacity-60"
                              />
                            </div>
                            <div className="flex items-end justify-end">
                              <button
                                type="button"
                                onClick={() => removeAdminVisitorRosterRow(index)}
                                disabled={isSavingBooking}
                                className="cursor-pointer rounded-md border border-red-300 px-3 py-2 text-sm font-bold text-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                삭제
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 flex justify-end">
                        <button
                          type="button"
                          onClick={addAdminVisitorRosterRow}
                          disabled={isSavingBooking}
                          className="cursor-pointer rounded-md border border-[#8e7cc3] px-4 py-2 text-sm font-bold text-[#8e7cc3] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          인원 추가하기
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex justify-end gap-2">
                  <button
                    onClick={() => void handleDeleteBooking()}
                    disabled={isDeletingBooking || isSavingBooking}
                    className="cursor-pointer rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isDeletingBooking ? "삭제 중..." : "예약 삭제"}
                  </button>
                  <button
                    onClick={closeBookingModal}
                    disabled={isDeletingBooking}
                    className="cursor-pointer rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-black"
                  >
                    닫기
                  </button>
                  <button
                    onClick={() => void handleSaveBooking()}
                    disabled={isSavingBooking || isDeletingBooking}
                    className="cursor-pointer rounded-md bg-[#8e7cc3] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSavingBooking ? "변경 중..." : "변경하기"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}

