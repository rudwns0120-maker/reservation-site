"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { FacilityDetailModal } from "@/components/facility-detail-modal";
import { EquipmentSelector } from "@/components/equipment-selector";
import {
  validateEquipmentSelection,
  type VisitorEntry,
} from "@/lib/booking-equipment";
import {
  buildFacilityGroups,
  getFacilityByName,
  getFacilityDisplayGroup,
  getFacilityEquipmentDefinitionsByName,
  sortFacilities,
  type SiteConfigData,
} from "@/lib/site-config";

const DEFAULT_COMPANY_OPTIONS = [
  "KOCCA",
  "시설운영사무국",
  "프로그램운영사무국",
  "빔스튜디오",
  "스위트앤데이터",
  "레인보우컴퍼니",
  "넥스트아트",
  "브이피비에스",
  "텍스타일디자인뱅크",
  "EG뮤지컬컴퍼니",
  "더웨이브스",
  "댄스트럭트",
  "투어라이브",
  "메제웍스",
  "틴커",
  "엑셀릭스",
  "루북",
  "트라이닷",
];

const TIME_SLOTS = [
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

function createEmptyMyBookingForm(facility = "") {
  return {
    facility,
    date: "",
    startTime: "09:00",
    endTime: "10:00",
    peopleCount: "",
    purpose: "",
    equipment: [],
    hasExternalVisitors: false,
  };
}

const PRODUCTION_FACILITY_NOTICE_TITLE = "제작지원시설 이용 안내";
const PRODUCTION_FACILITY_NOTICE_TEXT = `제작지원시설 이용 전 반드시 관리자에게 사전 연락 후 이용해 주시기 바랍니다.
사전 연락 없이 이용할 경우 무단이용으로 간주될 수 있으며, 이에 따른 기기 파손 및 시설 이용 중 발생한 문제에 대해서는 책임이 부과될 수 있습니다.

문의
시설운영사무국 02)6291-7007
안내데스크 02)6291-7000`;

const COMMON_RESERVATION_NOTICE_TITLE = "시설 이용 규정 안내";
const COMMON_RESERVATION_NOTICE_TEXT = `뉴콘텐츠기업지원센터 시설 이용 시 한국콘텐츠진흥원 관련 규정 및 아래 사항을 반드시 준수해야 하며, 이에 동의하지 않을 경우 시설 이용이 제한될 수 있습니다.
예약 신청 시 회의공간은 별도의 제한 사유가 없는 경우 자동 승인되며, 제작지원 시설은 관리자 검토를 거쳐 승인 여부가 결정됩니다.

승인 결과는 이메일을 통해 통보되오니, 승인 내용을 확인 후 이용하여 주시기 바랍니다.

이용 목적 및 제한
① 본 시설은 신기술 융합 콘텐츠 스타트업의 창작 활동 및 사업 성장을 지원을 위해 조성된 공공 목적의 공간으로, 아래 각 항목에 해당하는 경우 시설 사용이 제한되며 위반 시 즉시 퇴실 조치될 수 있습니다.
- 유해 콘텐츠(노출, 폭력, 음란물 등)가 포함된 촬영, 제작, 상영 등을 목적으로 하는 경우
- 특정 종교 및 정치 활동을 주된 목적으로 하는 경우
- 사전 협의 없이 강의, 홍보, 영업 등 상업 목적 행사를 진행하는 경우
- 특정 기업(대기업, 프랜차이즈 등)의 브랜드 마케팅, 광고 촬영 등 공간의 공공성을 훼손할 수 있는 상업 행위
- 시설을 반복적·상시적으로 독점 사용하는 등 공용 공간의 운영 목적에 반하는 행위
- 기타 센터 운영 취지와 부합하지 않거나, 공공성에 명백히 반한다고 판단되는 경우

※ 외주 콘텐츠 제작 등 영리 목적의 시설 이용은 입주기업 또는 멤버십 기업의 창작·사업 활동 범위 내에서 허용됩니다. (단, 장기 점유 · 특정 기업의 상업적 프로모션 등은 사전 협의가 필요합니다.)

이용 일반 수칙
① 뉴콘텐츠기업지원센터는 기본 시설 및 장비만을 제공하며, 시설 내 장비 연결, 기물 이동 등 부수적인 준비 사항은 이용자가 직접 수행해야 합니다.
② 이용자는 시설 및 장비 사용 전 상태를 사전 점검하여 이상 유무를 확인하여야 하며, 사용 후에는 원상복구를 완료해야 합니다.
③ 이상 발생 시에는 즉시 시설 운영 담당자에게 구두 또는 유선으로 보고하여야 하며, 무단 사용 또는 미보고로 인한 손상·분실에 대해서는 이용자에게 책임이 있습니다.
④ 시설 내 음식물은 반입 불가하며 위반 시 즉시 퇴실 조치 될 수 있습니다.
⑤ 뉴콘텐츠기업지원센터 제작지원 시설은 예약자 본인만 사용 가능하며, 타인 양도 및 대리 사용 등은 불가합니다. 예약자 없이 사용 시 즉시 퇴실 조치 될 수 있습니다.
⑥ 시설 사용 시간은 예약된 출입 시간부터 퇴실 시간까지를 원칙으로 하며, 다음 이용자를 위해 정해진 시간을 반드시 준수해야 합니다. 또한 임의로 사용시간 또는 기간을 연장할 수 없으며, 연장이 필요한 경우에는 반드시 사전에 담당자와 협의하여 승인을 받아야 합니다.
⑦ 시설 훼손의 위험이 있는 특수촬영(버블, 스모그, 페인트 등)은 허용되지 않으며, 시설 이용에 특이사항이 있을 경우 반드시 사전에 담당자와 협의 후 승인 하에 이용하여야 합니다.
⑧ 사용된 데이터 및 자료는 이용자가 개인 저장장치에 백업한 후 시설 내 장비에서 반드시 삭제하여야 하며, 시설 이용 종료 후에는 이용자와 담당자가 상호 확인 후 퇴실하는 것을 원칙으로 합니다.

이용자 준수 의무
① 시설 이용자는 시설 및 장비 사용 시 관리자로서의 주의 의무를 가지고 관리하여야 하며, 사용 기간 중 해당 시설이나 장비를 제3자에게 임의로 매매하거나 양도할 수 없습니다. 이를 위반하거나 이로 인해 사고가 발생한 경우 모든 책임은 이용자에게 있습니다.
② 시설 및 장비 일체는 임의로 개조하거나 개장할 수 없으며, 고유번호 또는 식별 표식 등을 훼손하거나 원상을 변경하는 모든 행위를 금지합니다.
③ 이용자는 제작지원시설 내 설치된 소프트웨어 외의 프로그램을 추가로 설치하고자 할 경우, 반드시 담당자의 사전 확인을 받아야 합니다. 사전 확인 없이 불법 소프트웨어 또는 규격 외 장치 등을 임의로 설치·사용하여 발생한 장비 손망실, 소프트웨어 오류, 법적 분쟁 등에 대한 모든 책임은 이용자에게 있습니다.
④ 퇴실 또는 장비 반납 시에는 통상적인 사용으로 인한 마모를 제외하고, 인수 시 상태로 원상 복구하여 반납하여야 합니다. 시설 또는 장비에 변동사항이 생긴 경우, 이를 은폐하지 않고 반드시 담당자에게 사실을 고지하여야 합니다.

사고 및 손해 책임
① 뉴콘텐츠기업지원센터는 시설물 및 장비 일체가 반출된 시점부터는 사용자 귀책사유(조작미숙, 부주의, 개조 등)로 인해 발생하는 모든 문제(시설 및 장비의 분실 또는 파손, 촬영분 이상, 인명피해 등)에 대하여 일절 책임을 지지 않습니다. 장비 사용 중 이상이 발생한 경우 즉시 사용을 중단하고 담당자에게 해당 사실을 보고하여 적절한 조치를 받아야 합니다.
② 사용자는 시설 또는 장비의 분실 및 파손으로 사고가 발생한 경우, 해당 시설 및 장비의 정상적인 회복에 소요되는 모든 비용(수리비, 재구입 비용, 임차 비용 포함)을 부담하여야 합니다.

운영상 제재 및 분쟁 처리
① 3회 이상 지각 및 무단 미사용 시, 추후 시설 이용에 제한을 둘 수 있으며, 일정 기간 예약이 불가할 수 있습니다.
② 본 사항에 명시되지 않은 사항은 상호 간 신의성실의 원칙에 따라 원만히 협의하여 해결하며, 해석에 이견이 있거나 누락된 사항이 발생할 경우에는 뉴콘텐츠기업지원센터의 판단에 따릅니다.`;

const COMMON_RESERVATION_NOTICE_CHECKBOX =
  "위 내용을 확인했으며, 시설 이용 규정에 동의합니다.";

function createEmptyVisitorEntry(): VisitorEntry {
  return {
    name: "",
    phone: "",
  };
}

function buildVisitorRosterRows(entries: VisitorEntry[] = []) {
  const normalizedRows = entries.map((entry) => ({
    name: String(entry.name || "").trim(),
    phone: formatMobilePhone(entry.phone),
  }));

  const minimumRowCount = Math.max(5, normalizedRows.length);

  return [
    ...normalizedRows,
    ...Array.from(
      { length: Math.max(0, minimumRowCount - normalizedRows.length) },
      () => createEmptyVisitorEntry()
    ),
  ];
}

function statusBadgeClass(status: string) {
  if (status === "승인") return "bg-[#e7f5ff] text-[#0d6efd]";
  if (status === "승인대기") return "bg-[#f1f3f5] text-[#666]";
  if (status === "취소") return "bg-[#fff5f5] text-[#fa5252]";
  if (status === "이용완료") return "bg-[#f8f9fa] text-[#868e96]";
  if (status === "반려") return "bg-[#fff0f6] text-[#d6336c]";
  return "bg-gray-100 text-black";
}

function formatTwoLineBookingDate(date: string) {
  const match = String(date || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) {
    return date || "-";
  }

  return `${match[1]}년\n${match[2]}월${match[3]}일`;
}

type LoggedInUser = {
  id: string;
  company: string;
  name: string;
  email: string;
  phone: string;
};

type ViewCategory =
  | "회의공간"
  | "제작지원시설_스튜디오"
  | "제작지원시설_편집실";

type BoardBooking = {
  id: string;
  facility: string;
  company: string;
  startTime: string;
  endTime: string;
  status: string;
};

type MyBooking = {
  id: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  facility: string;
  peopleCount: number;
  purpose: string;
  equipment: string[];
  hasExternalVisitors: boolean;
  visitorRoster: VisitorEntry[];
  status: string;
  createdAt: string;
};

type MyBookingForm = {
  facility: string;
  date: string;
  startTime: string;
  endTime: string;
  peopleCount: string;
  purpose: string;
  equipment: string[];
  hasExternalVisitors: boolean;
};

type CompanyApiRow = {
  id: string;
  name: string;
  sort_order: number;
};

function timeToMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function diffDaysFromToday(dateStr: string) {
  const today = new Date();
  const target = new Date(dateStr);

  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);

  return Math.floor(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
}

function isWeekend(dateStr: string) {
  const date = new Date(dateStr);
  const day = date.getDay();
  return day === 0 || day === 6;
}

function getSeoulNowInfo() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const map = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );

  return {
    date: `${map.year}-${map.month}-${map.day}`,
    minutes: Number(map.hour) * 60 + Number(map.minute),
  };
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

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function hasReservationStarted(bookingDate: string, startTime: string) {
  const seoulNow = getSeoulNowInfo();

  if (bookingDate < seoulNow.date) {
    return true;
  }

  if (bookingDate > seoulNow.date) {
    return false;
  }

  return timeToMinutes(startTime) <= seoulNow.minutes;
}

export default function Home() {
  const [companyOptions, setCompanyOptions] = useState<string[]>(
    DEFAULT_COMPANY_OPTIONS
  );

  const [showRegister, setShowRegister] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [currentUser, setCurrentUser] = useState<LoggedInUser | null>(null);
  const [siteConfig, setSiteConfig] = useState<SiteConfigData | null>(null);
  const [isFacilityDetailOpen, setIsFacilityDetailOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileEmail, setProfileEmail] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPhone1, setLoginPhone1] = useState("");
  const [loginPhone2, setLoginPhone2] = useState("");
  const [loginPhone3, setLoginPhone3] = useState("");

  const [selectedCompany, setSelectedCompany] = useState("선택하세요");
  const [registerCompanyDirect, setRegisterCompanyDirect] = useState("");
  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPhone1, setRegisterPhone1] = useState("");
  const [registerPhone2, setRegisterPhone2] = useState("");
  const [registerPhone3, setRegisterPhone3] = useState("");
  const [registerVerificationCode, setRegisterVerificationCode] = useState("");
  const [isSendingRegisterVerificationCode, setIsSendingRegisterVerificationCode] =
    useState(false);
  const [isCheckingRegisterVerificationCode, setIsCheckingRegisterVerificationCode] =
    useState(false);
  const [sentRegisterVerificationTarget, setSentRegisterVerificationTarget] =
    useState("");
  const [verifiedRegisterVerificationTarget, setVerifiedRegisterVerificationTarget] =
    useState("");

  const [viewCategory, setViewCategory] = useState<ViewCategory>("회의공간");
  const [viewDate, setViewDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [boardBookings, setBoardBookings] = useState<BoardBooking[]>([]);
  const [isLoadingBoard, setIsLoadingBoard] = useState(false);

  const [reservationFacility, setReservationFacility] = useState("");
  const [reservationDate, setReservationDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [reservationStart, setReservationStart] = useState("09:00");
  const [reservationEnd, setReservationEnd] = useState("10:00");
  const [reservationCount, setReservationCount] = useState("");
  const [reservationPurpose, setReservationPurpose] = useState("");
  const [reservationEquipments, setReservationEquipments] = useState<string[]>(
    []
  );
  const [reservationHasExternalVisitors, setReservationHasExternalVisitors] =
    useState(false);
  const [isSubmittingReservation, setIsSubmittingReservation] = useState(false);
  const [isProductionNoticeOpen, setIsProductionNoticeOpen] = useState(false);
  const [isCommonNoticeOpen, setIsCommonNoticeOpen] = useState(false);
  const [isReservationAgreementChecked, setIsReservationAgreementChecked] =
    useState(false);
  const [showMyReservations, setShowMyReservations] = useState(false);
  const [myBookings, setMyBookings] = useState<MyBooking[]>([]);
  const [myBookingFilterDate, setMyBookingFilterDate] = useState("");
  const [isLoadingMyBookings, setIsLoadingMyBookings] = useState(false);
  const [editingMyBooking, setEditingMyBooking] = useState<MyBooking | null>(
    null
  );
  const [myBookingForm, setMyBookingForm] =
    useState<MyBookingForm>(createEmptyMyBookingForm());
  const [isSavingMyBooking, setIsSavingMyBooking] = useState(false);
  const [processingMyBookingId, setProcessingMyBookingId] = useState<
    string | null
  >(null);
  const [visitorRosterBooking, setVisitorRosterBooking] =
    useState<MyBooking | null>(null);
  const [visitorRosterRows, setVisitorRosterRows] = useState<VisitorEntry[]>(
    []
  );
  const [isSavingVisitorRoster, setIsSavingVisitorRoster] = useState(false);

  const siteFacilities = useMemo(
    () => siteConfig?.facilities ?? [],
    [siteConfig]
  );
  const facilityOptions = useMemo(
    () => sortFacilities(siteFacilities).map((facility) => facility.name),
    [siteFacilities]
  );
  const dynamicFacilityGroups = useMemo(
    () =>
      buildFacilityGroups(
        siteConfig ?? {
          facilities: [],
          equipments: [],
        }
      ),
    [siteConfig]
  );
  const visibleFacilities = useMemo(() => {
    if (viewCategory === "회의공간") {
      return dynamicFacilityGroups["회의공간"];
    }

    return viewCategory === "제작지원시설_스튜디오"
      ? dynamicFacilityGroups["제작지원시설_스튜디오"]
      : dynamicFacilityGroups["제작지원시설_편집실"];
  }, [dynamicFacilityGroups, viewCategory]);

  const reservationSelectedFacility = useMemo(
    () =>
      siteConfig ? getFacilityByName(siteConfig, reservationFacility) : null,
    [reservationFacility, siteConfig]
  );
  const reservationEquipmentDefinitions = useMemo(
    () =>
      siteConfig
        ? getFacilityEquipmentDefinitionsByName(siteConfig, reservationFacility)
        : [],
    [reservationFacility, siteConfig]
  );
  const isStudioEquipmentFacility =
    reservationSelectedFacility?.equipmentMode === "quantity";
  const isOSFacility = reservationSelectedFacility?.equipmentMode === "single";
  const isMeetingSpaceReservation =
    reservationSelectedFacility?.category === "회의공간";
  const isProductionSupportReservation = !isMeetingSpaceReservation;
  const shouldShowEquipmentSection =
    reservationEquipmentDefinitions.length > 0;
  const reservationFacilityDetailGroupLabel = reservationSelectedFacility
    ? getFacilityDisplayGroup(reservationSelectedFacility.category)
    : "-";
  const reservationFacilityEquipmentLabels = reservationEquipmentDefinitions
    .filter((definition) => definition.showInFacilityDetail)
    .map((definition) => definition.label);

  const availableEndHours = useMemo(() => {
    return END_HOURS.filter(
      (hour) => timeToMinutes(hour) > timeToMinutes(reservationStart)
    );
  }, [reservationStart]);

  const registerPhone = useMemo(() => {
    if (!registerPhone1 && !registerPhone2 && !registerPhone3) {
      return "";
    }

    return `${registerPhone1}-${registerPhone2}-${registerPhone3}`;
  }, [registerPhone1, registerPhone2, registerPhone3]);

  const currentRegisterVerificationTarget = useMemo(() => {
    const email = registerEmail.trim().toLowerCase();
    return email && registerPhone ? `${email}::${registerPhone}` : "";
  }, [registerEmail, registerPhone]);

  const isRegisterEmailVerified =
    Boolean(currentRegisterVerificationTarget) &&
    currentRegisterVerificationTarget === verifiedRegisterVerificationTarget;

  const myBookingSelectedFacility = useMemo(
    () => (siteConfig ? getFacilityByName(siteConfig, myBookingForm.facility) : null),
    [myBookingForm.facility, siteConfig]
  );
  const myBookingEquipmentDefinitions = useMemo(
    () =>
      siteConfig
        ? getFacilityEquipmentDefinitionsByName(siteConfig, myBookingForm.facility)
        : [],
    [myBookingForm.facility, siteConfig]
  );
  const isMyBookingStudioEquipmentFacility =
    myBookingSelectedFacility?.equipmentMode === "quantity";
  const isMyBookingOsFacility =
    myBookingSelectedFacility?.equipmentMode === "single";

  const isMyBookingStartedApproved = Boolean(
    editingMyBooking &&
      editingMyBooking.status === "승인" &&
      hasReservationStarted(
        editingMyBooking.bookingDate,
        editingMyBooking.startTime
      )
  );

  const availableMyBookingStartHours = useMemo(() => {
    if (isMyBookingStartedApproved) {
      return [myBookingForm.startTime];
    }

    const seoulNow = getSeoulNowInfo();

    return START_HOURS.filter((hour) => {
      if (myBookingForm.date !== seoulNow.date) {
        return true;
      }

      if (timeToMinutes(hour) > seoulNow.minutes) {
        return true;
      }

      return (
        editingMyBooking?.bookingDate === myBookingForm.date &&
        editingMyBooking.startTime === hour
      );
    });
  }, [
    editingMyBooking,
    isMyBookingStartedApproved,
    myBookingForm.date,
    myBookingForm.startTime,
  ]);

  const availableMyBookingEndHours = useMemo(() => {
    return END_HOURS.filter(
      (hour) => timeToMinutes(hour) > timeToMinutes(myBookingForm.startTime)
    );
  }, [myBookingForm.startTime]);

  const isMyBookingEndTimeOnlyEdit = Boolean(
    editingMyBooking &&
      editingMyBooking.status === "승인" &&
      hasReservationStarted(
        editingMyBooking.bookingDate,
        editingMyBooking.startTime
      )
  );

  const handleLoadBookingsEffect = useEffectEvent(() => {
    void loadBookings();
  });

  const handleLoadMyBookingsEffect = useEffectEvent(() => {
    void loadMyBookings();
  });

  useEffect(() => {
    const saved = sessionStorage.getItem("nc_user");
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved) as LoggedInUser;
      setCurrentUser(parsed);
    } catch {
      sessionStorage.removeItem("nc_user");
    }
  }, []);

  useEffect(() => {
    void loadCompanies();
    void loadSiteConfig();
  }, []);

  useEffect(() => {
    if (facilityOptions.length === 0) {
      return;
    }

    if (!facilityOptions.includes(reservationFacility)) {
      setReservationFacility(facilityOptions[0]);
      setReservationEquipments([]);
    }

    if (!facilityOptions.includes(myBookingForm.facility)) {
      setMyBookingForm((prev) => ({
        ...prev,
        facility: facilityOptions[0],
        equipment: [],
      }));
    }
  }, [facilityOptions, myBookingForm.facility, reservationFacility]);

  useEffect(() => {
    if (
      sentRegisterVerificationTarget &&
      currentRegisterVerificationTarget !== sentRegisterVerificationTarget
    ) {
      setSentRegisterVerificationTarget("");
      setRegisterVerificationCode("");
    }

    if (
      verifiedRegisterVerificationTarget &&
      currentRegisterVerificationTarget !== verifiedRegisterVerificationTarget
    ) {
      setVerifiedRegisterVerificationTarget("");
      setRegisterVerificationCode("");
    }
  }, [
    currentRegisterVerificationTarget,
    sentRegisterVerificationTarget,
    verifiedRegisterVerificationTarget,
  ]);

  useEffect(() => {
    if (!availableEndHours.includes(reservationEnd)) {
      setReservationEnd(availableEndHours[0] ?? "19:00");
    }
  }, [availableEndHours, reservationEnd]);

  useEffect(() => {
    if (
      editingMyBooking &&
      !availableMyBookingStartHours.includes(myBookingForm.startTime)
    ) {
      setMyBookingForm((prev) => ({
        ...prev,
        startTime: availableMyBookingStartHours[0] ?? "09:00",
      }));
    }
  }, [
    availableMyBookingStartHours,
    editingMyBooking,
    myBookingForm.startTime,
  ]);

  useEffect(() => {
    if (
      editingMyBooking &&
      !availableMyBookingEndHours.includes(myBookingForm.endTime)
    ) {
      setMyBookingForm((prev) => ({
        ...prev,
        endTime: availableMyBookingEndHours[0] ?? "19:00",
      }));
    }
  }, [availableMyBookingEndHours, editingMyBooking, myBookingForm.endTime]);

  useEffect(() => {
    if (currentUser) {
      handleLoadBookingsEffect();
    }
  }, [currentUser, viewDate, viewCategory]);

  useEffect(() => {
    if (!currentUser) return;

    setProfileEmail(currentUser.email);
    setProfilePhone(currentUser.phone);
  }, [currentUser]);

  useEffect(() => {
    if (currentUser && showMyReservations) {
      handleLoadMyBookingsEffect();
    }
  }, [currentUser, showMyReservations]);

  async function loadCompanies() {
    try {
      const response = await fetch("/api/companies", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        return;
      }

      const names = (result.companies as CompanyApiRow[])
        .map((company) => company.name)
        .filter(Boolean);

      if (names.length > 0) {
        setCompanyOptions(names);
      }
    } catch (error) {
      console.error(error);
    }
  }

  async function loadSiteConfig() {
    try {
      const response = await fetch("/api/site-config", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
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

  function handlePhoneChange(
    value: string,
    maxLength: number,
    setter: (value: string) => void
  ) {
    const numbersOnly = value.replace(/[^0-9]/g, "").slice(0, maxLength);
    setter(numbersOnly);
  }

  function handleReservationFacilityChange(value: string) {
    setReservationFacility(value);
    setReservationEquipments([]);
    if (dynamicFacilityGroups["회의공간"].includes(value)) {
      setReservationHasExternalVisitors(false);
    }
  }

  async function loadMyBookings(filterDate = myBookingFilterDate) {
    if (!currentUser) return;

    try {
      setIsLoadingMyBookings(true);

      const params = new URLSearchParams({
        profileId: currentUser.id,
      });

      if (filterDate) {
        params.set("date", filterDate);
      }

      const response = await fetch(`/api/user/bookings?${params.toString()}`, {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "예약 내역을 불러오지 못했습니다.");
        return;
      }

      setMyBookings(result.bookings || []);
    } catch (error) {
      console.error(error);
      alert("예약 내역 조회 중 오류가 발생했습니다.");
    } finally {
      setIsLoadingMyBookings(false);
    }
  }

  function openMyBookings() {
    setShowMyReservations(true);
  }

  function closeMyBookings() {
    setShowMyReservations(false);
    setEditingMyBooking(null);
  }

  function openProfileModal() {
    if (!currentUser) return;

    setProfileEmail(currentUser.email);
    setProfilePhone(currentUser.phone);
    setIsProfileModalOpen(true);
  }

  function closeProfileModal() {
    setIsProfileModalOpen(false);
  }

  function openVisitorRosterModal(booking: MyBooking) {
    setVisitorRosterBooking(booking);
    setVisitorRosterRows(buildVisitorRosterRows(booking.visitorRoster));
  }

  function closeVisitorRosterModal() {
    setVisitorRosterBooking(null);
    setVisitorRosterRows([]);
  }

  function handleVisitorRosterRowChange(
    index: number,
    field: keyof VisitorEntry,
    value: string
  ) {
    setVisitorRosterRows((prev) =>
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

  function addVisitorRosterRow() {
    setVisitorRosterRows((prev) => [...prev, createEmptyVisitorEntry()]);
  }

  function removeVisitorRosterRow(index: number) {
    setVisitorRosterRows((prev) => {
      const next = prev.filter((_, rowIndex) => rowIndex !== index);
      return next.length > 0 ? next : [createEmptyVisitorEntry()];
    });
  }

  function openMyBookingEdit(booking: MyBooking) {
    setEditingMyBooking(booking);
    setMyBookingForm({
      facility: booking.facility,
      date: booking.bookingDate,
      startTime: booking.startTime,
      endTime: booking.endTime,
      peopleCount: String(booking.peopleCount || ""),
      purpose: booking.purpose || "",
      equipment: booking.equipment || [],
      hasExternalVisitors: booking.hasExternalVisitors,
    });
  }

  function closeMyBookingEdit() {
    setEditingMyBooking(null);
    setMyBookingForm(createEmptyMyBookingForm(facilityOptions[0] ?? ""));
  }

  async function handleCancelMyBooking(id: string) {
    if (!currentUser) return;

    if (!window.confirm("예약을 취소하시겠습니까?")) {
      return;
    }

    try {
      setProcessingMyBookingId(id);

      const response = await fetch(`/api/user/bookings/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "cancel",
          profileId: currentUser.id,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "예약 취소에 실패했습니다.");
        return;
      }

      alert(result.message || "예약이 취소되었습니다.");
      await loadMyBookings();
      await loadBookings();
    } catch (error) {
      console.error(error);
      alert("예약 취소 중 오류가 발생했습니다.");
    } finally {
      setProcessingMyBookingId(null);
    }
  }

  async function handleSaveMyBookingEdit() {
    if (!currentUser || !editingMyBooking) return;

    if (!myBookingForm.date) {
      alert("예약 날짜를 선택해 주세요.");
      return;
    }

    if (
      timeToMinutes(myBookingForm.startTime) >= timeToMinutes(myBookingForm.endTime)
    ) {
      alert("종료 시간은 시작 시간보다 뒤여야 합니다.");
      return;
    }

    if (!myBookingForm.peopleCount || Number(myBookingForm.peopleCount) < 1) {
      alert("인원수를 확인해 주세요.");
      return;
    }

    if (!myBookingForm.purpose.trim()) {
      alert("이용목적을 입력해 주세요.");
      return;
    }

    const equipmentValidationMessage = validateEquipmentSelection(
      myBookingForm.facility,
      myBookingForm.equipment,
      {
        equipmentMode: myBookingSelectedFacility?.equipmentMode ?? "none",
        equipmentDefinitions: myBookingEquipmentDefinitions,
      }
    );
    if (equipmentValidationMessage) {
      alert(equipmentValidationMessage);
      return;
    }

    if (
      isMyBookingStudioEquipmentFacility &&
      myBookingForm.equipment.length === 0
    ) {
      alert("장비를 1개 이상 선택해 주세요.");
      return;
    }

    if (isMyBookingOsFacility && myBookingForm.equipment.length !== 1) {
      alert("운영체제는 Window 또는 Mac 중 하나만 선택해 주세요.");
      return;
    }

    try {
      setIsSavingMyBooking(true);

      const response = await fetch(`/api/user/bookings/${editingMyBooking.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "update",
          profileId: currentUser.id,
          facility: myBookingForm.facility,
          date: myBookingForm.date,
          startTime: myBookingForm.startTime,
          endTime: myBookingForm.endTime,
          peopleCount: Number(myBookingForm.peopleCount),
          purpose: myBookingForm.purpose.trim(),
          equipment: myBookingForm.equipment,
          hasExternalVisitors: myBookingForm.hasExternalVisitors,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "예약 수정에 실패했습니다.");
        return;
      }

      alert(result.message || "예약이 수정되었습니다.");
      closeMyBookingEdit();
      await loadMyBookings();
      await loadBookings();
    } catch (error) {
      console.error(error);
      alert("예약 수정 중 오류가 발생했습니다.");
    } finally {
      setIsSavingMyBooking(false);
    }
  }

  async function handleSaveVisitorRoster() {
    if (!currentUser || !visitorRosterBooking) return;

    const hasIncompleteEntry = visitorRosterRows.some(
      (entry) => Boolean(entry.name.trim()) !== Boolean(entry.phone.trim())
    );

    if (hasIncompleteEntry) {
      alert("성함과 전화번호를 모두 입력해 주세요.");
      return;
    }

    const filledVisitorRoster = visitorRosterRows
      .map((entry) => ({
        name: entry.name.trim(),
        phone: formatMobilePhone(entry.phone),
      }))
      .filter((entry) => entry.name && entry.phone);

    if (filledVisitorRoster.length === 0) {
      alert("출입 명단을 1명 이상 입력해 주세요.");
      return;
    }

    const hasInvalidPhone = filledVisitorRoster.some(
      (entry) => !/^\d{3}-\d{4}-\d{4}$/.test(entry.phone)
    );

    if (hasInvalidPhone) {
      alert("전화번호는 010-0000-0000 형식으로 입력해 주세요.");
      return;
    }

    try {
      setIsSavingVisitorRoster(true);

      const response = await fetch(`/api/user/bookings/${visitorRosterBooking.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "visitorRoster",
          profileId: currentUser.id,
          visitorRoster: filledVisitorRoster,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "출입 명단 제출에 실패했습니다.");
        return;
      }

      alert(
        result.message || "출입 명단이 제출되었습니다. 관리자 검토 후 이용해 주세요."
      );
      closeVisitorRosterModal();
      await loadMyBookings();
    } catch (error) {
      console.error(error);
      alert("출입 명단 제출 중 오류가 발생했습니다.");
    } finally {
      setIsSavingVisitorRoster(false);
    }
  }

  async function handleSaveProfile() {
    if (!currentUser) return;

    const email = profileEmail.trim().toLowerCase();
    const phone = formatMobilePhone(profilePhone);

    if (!isValidEmail(email)) {
      alert("이메일 형식을 확인해 주세요.");
      return;
    }

    if (!/^\d{3}-\d{4}-\d{4}$/.test(phone)) {
      alert("휴대폰 번호 형식을 확인해 주세요.");
      return;
    }

    try {
      setIsSavingProfile(true);

      const response = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          profileId: currentUser.id,
          email,
          phone,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "내 정보 수정에 실패했습니다.");
        return;
      }

      setCurrentUser(result.user);
      sessionStorage.setItem("nc_user", JSON.stringify(result.user));
      setIsProfileModalOpen(false);
      alert(result.message || "내 정보가 수정되었습니다.");
    } catch (error) {
      console.error(error);
      alert("내 정보 수정 중 오류가 발생했습니다.");
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function loadBookings() {
    try {
      setIsLoadingBoard(true);

      const response = await fetch(
        `/api/bookings?date=${encodeURIComponent(
          viewDate
        )}&category=${encodeURIComponent(viewCategory)}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "예약 현황을 불러오지 못했습니다.");
        return;
      }

      setBoardBookings(result.bookings || []);
    } catch (error) {
      console.error(error);
      alert("예약 현황 조회 중 오류가 발생했습니다.");
    } finally {
      setIsLoadingBoard(false);
    }
  }

  function getBookingStartingAt(facility: string, slot: string) {
    const slotStart = slot.split("~")[0];
    return boardBookings.find(
      (booking) =>
        booking.facility === facility && booking.startTime === slotStart
    );
  }

  function isCoveredByPreviousBooking(facility: string, slot: string) {
    const slotStart = slot.split("~")[0];
    const current = timeToMinutes(slotStart);

    return boardBookings.some((booking) => {
      if (booking.facility !== facility) return false;

      const bookingStart = timeToMinutes(booking.startTime);
      const bookingEnd = timeToMinutes(booking.endTime);

      return bookingStart < current && current < bookingEnd;
    });
  }

  function getBookingRowSpan(booking: BoardBooking) {
    return Math.max(
      1,
      (timeToMinutes(booking.endTime) - timeToMinutes(booking.startTime)) / 60
    );
  }

  async function handleLogin() {
    if (!loginEmail.trim()) {
      alert("이메일 주소를 입력해 주세요.");
      return;
    }

    if (!loginPhone1 || !loginPhone2 || !loginPhone3) {
      alert("연락처를 모두 입력해 주세요.");
      return;
    }

    if (
      loginPhone1.length !== 3 ||
      loginPhone2.length !== 4 ||
      loginPhone3.length !== 4
    ) {
      alert("연락처 형식을 확인해 주세요.");
      return;
    }

    const phone = `${loginPhone1}-${loginPhone2}-${loginPhone3}`;

    try {
      setIsLoggingIn(true);

      const response = await fetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: loginEmail.trim().toLowerCase(),
          phone,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "로그인에 실패했습니다.");
        return;
      }

      setCurrentUser(result.user);
      sessionStorage.setItem("nc_user", JSON.stringify(result.user));
      setLoginEmail("");
      setLoginPhone1("");
      setLoginPhone2("");
      setLoginPhone3("");
      setShowRegister(false);
    } catch (error) {
      console.error(error);
      alert("로그인 중 오류가 발생했습니다.");
    } finally {
      setIsLoggingIn(false);
    }
  }

  function getRegisterPayload() {
    const finalCompany =
      selectedCompany === "기타"
        ? registerCompanyDirect.trim()
        : selectedCompany;

    if (
      selectedCompany === "선택하세요" ||
      !selectedCompany ||
      !finalCompany.trim()
    ) {
      alert("기업명을 선택해 주세요.");
      return null;
    }

    if (!registerName.trim()) {
      alert("성함을 입력해 주세요.");
      return null;
    }

    const email = registerEmail.trim().toLowerCase();

    if (!email) {
      alert("이메일 주소를 입력해 주세요.");
      return null;
    }

    if (!isValidEmail(email)) {
      alert("이메일 형식을 확인해 주세요.");
      return null;
    }

    if (!registerPhone1 || !registerPhone2 || !registerPhone3) {
      alert("연락처를 모두 입력해 주세요.");
      return null;
    }

    if (
      registerPhone1.length !== 3 ||
      registerPhone2.length !== 4 ||
      registerPhone3.length !== 4
    ) {
      alert("연락처 형식을 확인해 주세요.");
      return null;
    }

    const phone = `${registerPhone1}-${registerPhone2}-${registerPhone3}`;

    return {
      company: finalCompany,
      name: registerName.trim(),
      email,
      phone,
    };
  }

  function resetRegisterForm() {
    setSelectedCompany("선택하세요");
    setRegisterCompanyDirect("");
    setRegisterName("");
    setRegisterEmail("");
    setRegisterPhone1("");
    setRegisterPhone2("");
    setRegisterPhone3("");
    setRegisterVerificationCode("");
    setSentRegisterVerificationTarget("");
    setVerifiedRegisterVerificationTarget("");
  }

  async function handleSendRegisterVerificationCode() {
    const payload = getRegisterPayload();

    if (!payload) {
      return;
    }

    try {
      setIsSendingRegisterVerificationCode(true);

      const response = await fetch("/api/register/email-verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: payload.email,
          phone: payload.phone,
          name: payload.name,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "인증코드 발송에 실패했습니다.");
        return;
      }

      setSentRegisterVerificationTarget(
        `${payload.email}::${payload.phone}`
      );
      setVerifiedRegisterVerificationTarget("");
      setRegisterVerificationCode("");
      alert(result.message || "인증코드를 발송했습니다.");
    } catch (error) {
      console.error(error);
      alert("인증코드 발송 중 오류가 발생했습니다.");
    } finally {
      setIsSendingRegisterVerificationCode(false);
    }
  }

  async function handleVerifyRegisterEmail() {
    const payload = getRegisterPayload();

    if (!payload) {
      return;
    }

    if (!/^\d{6}$/.test(registerVerificationCode.trim())) {
      alert("6자리 인증코드를 입력해 주세요.");
      return;
    }

    try {
      setIsCheckingRegisterVerificationCode(true);

      const response = await fetch("/api/register/email-verification", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: payload.email,
          phone: payload.phone,
          code: registerVerificationCode.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "이메일 인증에 실패했습니다.");
        return;
      }

      setVerifiedRegisterVerificationTarget(
        `${payload.email}::${payload.phone}`
      );
      alert(result.message || "이메일 인증이 완료되었습니다.");
    } catch (error) {
      console.error(error);
      alert("이메일 인증 확인 중 오류가 발생했습니다.");
    } finally {
      setIsCheckingRegisterVerificationCode(false);
    }
  }

  async function handleRegister() {
    const payload = getRegisterPayload();

    if (!payload) {
      return;
    }

    if (!isRegisterEmailVerified) {
      alert("이메일 인증을 완료해 주세요.");
      return;
    }

    try {
      setIsRegistering(true);

      const response = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "회원가입에 실패했습니다.");
        return;
      }

      alert(result.message || "회원가입이 완료되었습니다.");

      resetRegisterForm();
      setShowRegister(false);
    } catch (err) {
      console.error(err);
      alert("회원가입 중 오류가 발생했습니다.");
    } finally {
      setIsRegistering(false);
    }
  }

  async function submitReservationRequest(skipNotices = false) {
    if (!currentUser) {
      alert("로그인 정보가 없습니다.");
      return;
    }

    if (!reservationDate) {
      alert("예약 날짜를 선택해 주세요.");
      return;
    }

    const diff = diffDaysFromToday(reservationDate);
    if (diff < 0) {
      alert("이미 지난 날짜는 예약할 수 없습니다.");
      return;
    }

    if (diff > 30) {
      alert("예약은 오늘 기준 30일 이내만 가능합니다.");
      return;
    }

    if (isWeekend(reservationDate)) {
      alert("주말은 예약할 수 없습니다.");
      return;
    }

    const seoulNow = getSeoulNowInfo();
    if (
      reservationDate === seoulNow.date &&
      timeToMinutes(reservationStart) <= seoulNow.minutes
    ) {
      alert("이미 지난 시간대는 예약할 수 없습니다.");
      return;
    }

    if (timeToMinutes(reservationStart) >= timeToMinutes(reservationEnd)) {
      alert("종료 시간은 시작 시간보다 뒤여야 합니다.");
      return;
    }

    if (!reservationCount || Number(reservationCount) < 1) {
      alert("인원수를 입력해 주세요.");
      return;
    }

    if (!reservationPurpose.trim()) {
      alert("이용목적을 입력해 주세요.");
      return;
    }

    const equipmentValidationMessage = validateEquipmentSelection(
      reservationFacility,
      reservationEquipments,
      {
        equipmentMode: reservationSelectedFacility?.equipmentMode ?? "none",
        equipmentDefinitions: reservationEquipmentDefinitions,
      }
    );
    if (equipmentValidationMessage) {
      alert(equipmentValidationMessage);
      return;
    }

    if (!skipNotices) {
      if (isProductionSupportReservation) {
        setIsProductionNoticeOpen(true);
        return;
      }

      openCommonReservationNotice();
      return;
    }

    try {
      setIsSubmittingReservation(true);

      const category = reservationSelectedFacility?.category ?? "회의공간";

      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          profileId: currentUser.id,
          company: currentUser.company,
          name: currentUser.name,
          email: currentUser.email,
          facility: reservationFacility,
          date: reservationDate,
          startTime: reservationStart,
          endTime: reservationEnd,
          peopleCount: Number(reservationCount),
          purpose: reservationPurpose.trim(),
          equipment: reservationEquipments,
          hasExternalVisitors: reservationHasExternalVisitors,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        alert(result.message || "예약 신청에 실패했습니다.");
        return;
      }

      alert(result.message || "예약 신청이 완료되었습니다.");

      closeReservationNotices();
      setReservationDate(new Date().toISOString().split("T")[0]);
      setReservationFacility(facilityOptions[0] ?? "");
      setReservationStart("09:00");
      setReservationEnd("10:00");
      setReservationCount("");
      setReservationPurpose("");
      setReservationEquipments([]);
      setReservationHasExternalVisitors(false);

      setViewDate(reservationDate);
      setViewCategory(category);

      await loadBookings();
    } catch (error) {
      console.error(error);
      alert("예약 신청 중 오류가 발생했습니다.");
    } finally {
      setIsSubmittingReservation(false);
    }
  }

  function openCommonReservationNotice() {
    setIsReservationAgreementChecked(false);
    setIsCommonNoticeOpen(true);
  }

  function closeReservationNotices() {
    setIsProductionNoticeOpen(false);
    setIsCommonNoticeOpen(false);
    setIsReservationAgreementChecked(false);
  }

  function handleReservationSubmit() {
    void submitReservationRequest(false);
  }

  function handleConfirmProductionNotice() {
    setIsProductionNoticeOpen(false);
    openCommonReservationNotice();
  }

  function handleDisagreeCommonNotice() {
    closeReservationNotices();
    alert("이용 규정에 동의하지 않으면 예약 신청이 불가합니다.");
  }

  async function handleAgreeCommonNotice() {
    if (!isReservationAgreementChecked) {
      alert("이용 규정에 동의해야 예약 신청이 가능합니다.");
      return;
    }

    setIsCommonNoticeOpen(false);
    await submitReservationRequest(true);
  }

  function handleLogout() {
    sessionStorage.removeItem("nc_user");
    setCurrentUser(null);
    setBoardBookings([]);
    setIsFacilityDetailOpen(false);
    setShowMyReservations(false);
    setMyBookings([]);
    setEditingMyBooking(null);
    setMyBookingForm(createEmptyMyBookingForm(facilityOptions[0] ?? ""));
    setIsProfileModalOpen(false);
  }

  if (currentUser) {
    return (
      <main className="min-h-screen bg-[#f9f9fb] p-5">
        <div className="mx-auto max-w-6xl">
          <div className="mb-5 flex flex-col gap-3 rounded-xl bg-white p-5 shadow-[0_4px_12px_rgba(0,0,0,0.05)] sm:flex-row sm:items-center sm:justify-between">
            <div className="text-black">
              <p className="font-bold">
                👤 {currentUser.company} / {currentUser.name}
              </p>
              <p className="mt-1 text-sm text-gray-600">{currentUser.email}</p>
            </div>

            <div className="grid w-full grid-cols-[0.95fr_1.6fr_0.75fr] gap-1.5 sm:w-auto sm:grid-cols-none sm:flex sm:flex-wrap sm:gap-2">
              <button
                onClick={openProfileModal}
                className="min-w-0 cursor-pointer whitespace-nowrap rounded-md border border-gray-300 px-1.5 py-2 text-[10px] font-bold tracking-tight text-black sm:px-4 sm:text-sm"
              >
                내 정보 관리
              </button>
              <button
                onClick={showMyReservations ? closeMyBookings : openMyBookings}
                className="min-w-0 cursor-pointer whitespace-nowrap rounded-md border border-[#8e7cc3] px-1.5 py-2 text-[10px] font-bold tracking-tight text-[#8e7cc3] sm:px-4 sm:text-sm"
              >
                {showMyReservations ? "예약 신청으로 돌아가기" : "내 예약 관리"}
              </button>
              <button
                onClick={handleLogout}
                className="min-w-0 cursor-pointer whitespace-nowrap rounded-md border border-red-300 px-1.5 py-2 text-[10px] font-bold tracking-tight text-red-500 sm:px-4 sm:text-sm"
              >
                로그아웃
              </button>
            </div>
          </div>

          <div className="space-y-5">
            {!showMyReservations && (
              <>
            <div className="rounded-xl bg-white p-5 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
              <h2 className="mb-4 text-lg font-bold text-[#674ea7]">
                📅 시설 예약 현황
              </h2>

              <div className="mb-4 grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <select
                  value={viewCategory}
                  onChange={(e) =>
                    setViewCategory(e.target.value as ViewCategory)
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                >
                  <option value="회의공간">회의공간</option>
                  <option value="제작지원시설_스튜디오">
                    제작지원시설_스튜디오
                  </option>
                  <option value="제작지원시설_편집실">
                    제작지원시설_편집실
                  </option>
                </select>
                <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-2">
                  <input
                    type="date"
                    value={viewDate}
                    onChange={(e) => setViewDate(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                  />
                  <button
                    onClick={loadBookings}
                    className="cursor-pointer rounded-md bg-black px-4 py-2 text-sm font-bold text-white"
                  >
                    조회
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-max min-w-full border-collapse text-center text-xs md:text-sm">
                  <thead>
                    <tr className="bg-[#8e7cc3] text-white">
                      <th className="sticky left-0 z-20 min-w-[72px] border border-[#674ea7] bg-[#8e7cc3] px-2 py-3 shadow-[1px_0_0_0_#674ea7] md:static md:min-w-[140px] md:px-3 md:shadow-none">
                        시간
                      </th>
                      {visibleFacilities.map((facility) => (
                        <th
                          key={facility}
                          className="min-w-[118px] border border-[#674ea7] px-2 py-3 break-keep md:min-w-[140px] md:px-3"
                        >
                          {facility}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {TIME_SLOTS.map((slot) => (
                      <tr key={slot}>
                        <td className="sticky left-0 z-10 border border-gray-200 bg-gray-50 px-2 py-2 font-bold text-black shadow-[1px_0_0_0_#e5e7eb] md:static md:px-3 md:shadow-none">
                          {slot}
                        </td>

                        {visibleFacilities.map((facility) => {
                          if (isCoveredByPreviousBooking(facility, slot)) {
                            return null;
                          }

                          const booking = getBookingStartingAt(facility, slot);

                          if (booking) {
                            return (
                                <td
                                  key={`${slot}-${facility}`}
                                  rowSpan={getBookingRowSpan(booking)}
                                  className="border border-gray-200 bg-[#ffd43b] px-2 py-2 align-middle font-bold text-[#856404] break-keep md:px-3"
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

              {isLoadingBoard && (
                <p className="mt-3 text-sm text-gray-500">불러오는 중...</p>
              )}
            </div>

            <div className="rounded-xl bg-white p-5 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
              <h2 className="mb-4 text-lg font-bold text-[#674ea7]">
                ✍️ 신규 예약 신청
              </h2>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    시설
                  </label>
                  <select
                    value={reservationFacility}
                    onChange={(e) =>
                      handleReservationFacilityChange(e.target.value)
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

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    시설 정보
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsFacilityDetailOpen(true)}
                    disabled={!reservationSelectedFacility}
                    className="w-full cursor-pointer rounded-md border border-[#8e7cc3] px-3 py-2 text-sm font-bold text-[#8e7cc3] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    시설 상세정보 확인
                  </button>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    시작
                  </label>
                  <select
                    value={reservationStart}
                    onChange={(e) => setReservationStart(e.target.value)}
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
                    value={reservationEnd}
                    onChange={(e) => setReservationEnd(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  >
                    {availableEndHours.map((hour) => (
                      <option key={hour} value={hour}>
                        {hour}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    날짜
                  </label>
                  <input
                    type="date"
                    value={reservationDate}
                    onChange={(e) => setReservationDate(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    인원수
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="명"
                    value={reservationCount}
                    onChange={(e) =>
                      setReservationCount(
                        e.target.value.replace(/[^0-9]/g, "")
                      )
                    }
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black placeholder:text-[#CFCFCF] outline-none"
                  />
                </div>

                {shouldShowEquipmentSection && (
                  <div className="md:col-span-2">
                    <label className="mb-2 block text-sm font-bold text-black">
                      {isOSFacility ? "운영체제 선택" : "장비 선택"}
                    </label>

                    <div className="max-h-64 overflow-y-auto rounded-md border border-gray-300 bg-white">
                      <EquipmentSelector
                        definitions={reservationEquipmentDefinitions}
                        selected={reservationEquipments}
                        onChange={setReservationEquipments}
                        inputName="reservation-equipment"
                      />
                    </div>

                    {isStudioEquipmentFacility && (
                      <p className="mt-2 text-xs text-gray-500">
                        * &apos;시설 내 장비 미사용&apos; 선택 시 &apos;외부 개인 장비 반입&apos; 외 다른 장비는 함께 선택할 수 없습니다.
                      </p>
                    )}
                  </div>
                )}

                {isProductionSupportReservation && (
                  <div className="md:col-span-2 rounded-xl border border-[#e7e2f4] bg-[#f7f5fc] px-4 py-3 text-sm text-gray-700">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={reservationHasExternalVisitors}
                        onChange={(e) =>
                          setReservationHasExternalVisitors(e.target.checked)
                        }
                        className="mt-1"
                      />
                      <span>
                        외부 출입 인원이 있습니다.
                        <span className="mt-1 block text-xs text-gray-500">
                          외부 출입 인원이 있는 경우 예약 후 내 예약 관리에서
                          &apos;출입 명단 제출&apos; 버튼을 눌러 명단을 제출해 주세요.
                        </span>
                      </span>
                    </label>
                  </div>
                )}

                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-bold text-black">
                    이용목적
                  </label>
                  <input
                    type="text"
                    placeholder="이용목적을 입력해 주세요"
                    value={reservationPurpose}
                    onChange={(e) => setReservationPurpose(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black placeholder:text-[#CFCFCF] outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <button
                    onClick={handleReservationSubmit}
                    disabled={isSubmittingReservation}
                    className="mt-2 w-full cursor-pointer rounded-md bg-[#8e7cc3] py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmittingReservation ? "처리 중..." : "예약 신청 제출"}
                  </button>
                </div>

                <div className="md:col-span-2">
                  <div className="rounded-xl border border-[#e7e2f4] bg-[#f7f5fc] px-4 py-3 text-sm text-gray-700">
                    <p className="font-bold text-[#674ea7]">문의 전화</p>
                    <p className="mt-1">시설운영사무국 : 02)6291-7007</p>
                    <p>안내데스크 : 02)6291-7000</p>
                  </div>
                </div>
              </div>
            </div>
              </>
            )}

            {showMyReservations && (
              <div className="rounded-xl bg-white p-5 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
                <div className="mb-5 flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="text-lg font-bold text-[#674ea7]">
                    📋 내 예약 관리
                  </h2>
                  <button
                    onClick={closeMyBookings}
                    className="cursor-pointer rounded-md border border-gray-300 px-4 py-2 text-sm font-bold text-black"
                  >
                    뒤로가기
                  </button>
                </div>

                <div className="mb-5 rounded-lg bg-gray-50 p-4">
                  <label className="mb-2 block text-sm font-bold text-black">
                    이용일 기준 조회
                  </label>
                  <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_96px_96px] md:items-center">
                    <input
                      type="date"
                      value={myBookingFilterDate}
                      onChange={(e) => setMyBookingFilterDate(e.target.value)}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-black outline-none"
                    />
                    <button
                      onClick={() => void loadMyBookings()}
                      disabled={isLoadingMyBookings}
                      className="cursor-pointer whitespace-nowrap rounded-md bg-black px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isLoadingMyBookings ? "조회 중..." : "조회"}
                    </button>
                    <button
                      onClick={() => {
                        setMyBookingFilterDate("");
                        void loadMyBookings("");
                      }}
                      disabled={isLoadingMyBookings}
                      className="cursor-pointer whitespace-nowrap rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      전체
                    </button>
                  </div>
                </div>

                <div className="space-y-3 md:hidden">
                  {myBookings.length === 0 ? (
                    <div className="rounded-lg border border-gray-200 px-4 py-8 text-center text-sm text-black">
                      {isLoadingMyBookings
                        ? "불러오는 중..."
                        : "예약 내역이 없습니다."}
                    </div>
                  ) : (
                    myBookings.map((booking) => {
                      const canManage =
                        booking.status === "승인" ||
                        booking.status === "승인대기";
                      const endTimeOnlyEdit =
                        booking.status === "승인" &&
                        hasReservationStarted(
                          booking.bookingDate,
                          booking.startTime
                        );

                      return (
                        <div
                          key={`mobile-${booking.id}`}
                          className="rounded-xl border border-gray-200 bg-white p-4 text-black"
                        >
                          <div className="grid grid-cols-[minmax(0,1.16fr)_minmax(0,1.16fr)_92px] gap-x-2 gap-y-4 text-center">
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-gray-500">
                                이용날짜
                              </p>
                              <p className="mt-1 flex min-h-[42px] items-center justify-center whitespace-pre-line text-sm font-bold leading-5 break-keep">
                                {formatTwoLineBookingDate(booking.bookingDate)}
                              </p>
                            </div>

                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-gray-500">
                                시설
                              </p>
                              <p className="mt-1 flex min-h-[42px] items-center justify-center text-sm font-bold leading-5 break-keep">
                                {booking.facility}
                              </p>
                            </div>

                            <div className="row-span-2 flex min-h-[100px] items-center justify-center">
                              <p className="sr-only">
                                {booking.hasExternalVisitors
                                  ? "명단제출 및 관리"
                                  : "관리"}
                              </p>
                              <div className="flex w-full flex-col justify-center gap-1.5">
                                {canManage ? (
                                  booking.hasExternalVisitors ? (
                                    <>
                                      <button
                                        onClick={() => openVisitorRosterModal(booking)}
                                        className="w-full cursor-pointer whitespace-nowrap rounded-md border border-[#674ea7] px-1.5 py-2 text-[10px] font-bold leading-none text-[#674ea7]"
                                      >
                                        명단제출
                                      </button>
                                      <div className="flex w-full gap-1">
                                        <button
                                          onClick={() => openMyBookingEdit(booking)}
                                          disabled={
                                            processingMyBookingId === booking.id
                                          }
                                          className="flex-1 cursor-pointer whitespace-nowrap rounded-md border border-[#8e7cc3] px-1 py-2 text-[10px] font-bold leading-none text-[#8e7cc3] disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                          {endTimeOnlyEdit
                                            ? "종료시간 수정"
                                            : "수정"}
                                        </button>
                                        <button
                                          onClick={() =>
                                            void handleCancelMyBooking(
                                              booking.id
                                            )
                                          }
                                          disabled={
                                            processingMyBookingId === booking.id
                                          }
                                          className="flex-1 cursor-pointer whitespace-nowrap rounded-md border border-red-300 px-1 py-2 text-[10px] font-bold leading-none text-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                          {processingMyBookingId === booking.id
                                            ? "처리 중..."
                                            : "취소"}
                                        </button>
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        onClick={() => openMyBookingEdit(booking)}
                                        disabled={
                                          processingMyBookingId === booking.id
                                        }
                                        className="w-full cursor-pointer whitespace-nowrap rounded-md border border-[#8e7cc3] px-1.5 py-2 text-[10px] font-bold leading-none text-[#8e7cc3] disabled:cursor-not-allowed disabled:opacity-60"
                                      >
                                        {endTimeOnlyEdit
                                          ? "종료시간 수정"
                                          : "수정"}
                                      </button>
                                      <button
                                        onClick={() =>
                                          void handleCancelMyBooking(booking.id)
                                        }
                                        disabled={
                                          processingMyBookingId === booking.id
                                        }
                                        className="w-full cursor-pointer whitespace-nowrap rounded-md border border-red-300 px-1.5 py-2 text-[10px] font-bold leading-none text-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                                      >
                                        {processingMyBookingId === booking.id
                                          ? "처리 중..."
                                          : "취소"}
                                      </button>
                                    </>
                                  )
                                ) : (
                                  <span className="text-xs text-gray-500">-</span>
                                )}
                              </div>
                            </div>

                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-gray-500">
                                이용시간
                              </p>
                              <p className="mt-1 flex min-h-[42px] items-center justify-center text-sm font-bold leading-5 break-keep">
                                {booking.startTime} - {booking.endTime}
                              </p>
                            </div>

                            <div className="min-w-[76px]">
                              <p className="text-[11px] font-medium text-gray-500">
                                상태
                              </p>
                              <div className="mt-1 flex min-h-[42px] items-center justify-center">
                                <span
                                  className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold ${statusBadgeClass(
                                    booking.status
                                  )}`}
                                >
                                  {booking.status}
                                </span>
                              </div>
                            </div>

                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="hidden overflow-x-auto rounded-lg border border-gray-200 md:block">
                  <table className="min-w-full border-collapse text-center text-sm">
                    <thead className="bg-gray-50">
                      <tr className="border-b border-gray-200 text-black">
                        <th className="px-3 py-3">이용날짜</th>
                        <th className="px-3 py-3">이용시간</th>
                        <th className="px-3 py-3">시설</th>
                        <th className="px-3 py-3">상태</th>
                        <th className="px-3 py-3">관리</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myBookings.length === 0 ? (
                        <tr className="text-black">
                          <td colSpan={5} className="px-3 py-8">
                            {isLoadingMyBookings
                              ? "불러오는 중..."
                              : "예약 내역이 없습니다."}
                          </td>
                        </tr>
                      ) : (
                        myBookings.map((booking) => {
                          const canManage =
                            booking.status === "승인" ||
                            booking.status === "승인대기";
                          const endTimeOnlyEdit =
                            booking.status === "승인" &&
                            hasReservationStarted(
                              booking.bookingDate,
                              booking.startTime
                            );

                          return (
                            <tr
                              key={booking.id}
                              className="border-b border-gray-100 text-black last:border-b-0"
                            >
                              <td className="px-3 py-3 text-center">
                                {booking.bookingDate}
                              </td>
                              <td className="px-3 py-3 text-center">
                                {booking.startTime} - {booking.endTime}
                              </td>
                              <td className="px-3 py-3 text-center">
                                {booking.facility}
                              </td>
                              <td className="px-3 py-3 text-center">
                                <span
                                  className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${statusBadgeClass(
                                    booking.status
                                  )}`}
                                >
                                  {booking.status}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-center">
                                <div className="flex flex-wrap justify-center gap-2">
                                  {canManage ? (
                                    <>
                                      {booking.hasExternalVisitors && (
                                        <button
                                          onClick={() =>
                                            openVisitorRosterModal(booking)
                                          }
                                          className="cursor-pointer rounded-md border border-[#674ea7] px-3 py-1.5 text-xs font-bold text-[#674ea7]"
                                        >
                                          출입 명단 제출
                                        </button>
                                      )}
                                      <button
                                        onClick={() => openMyBookingEdit(booking)}
                                        disabled={processingMyBookingId === booking.id}
                                        className="cursor-pointer rounded-md border border-[#8e7cc3] px-3 py-1.5 text-xs font-bold text-[#8e7cc3] disabled:cursor-not-allowed disabled:opacity-60"
                                      >
                                        {endTimeOnlyEdit ? "종료시간 수정" : "수정"}
                                      </button>
                                      <button
                                        onClick={() =>
                                          void handleCancelMyBooking(booking.id)
                                        }
                                        disabled={processingMyBookingId === booking.id}
                                        className="cursor-pointer rounded-md border border-red-300 px-3 py-1.5 text-xs font-bold text-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                                      >
                                        {processingMyBookingId === booking.id
                                          ? "처리 중..."
                                          : "취소"}
                                      </button>
                                    </>
                                  ) : (
                                    <span className="text-xs text-gray-500">-</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {editingMyBooking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-4">
            <div className="max-h-[90vh] w-full max-w-[720px] overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_10px_25px_rgba(0,0,0,0.18)]">
              <div className="mb-5 flex items-center justify-between">
                <h3 className="text-lg font-bold text-black">예약 수정</h3>
                <button
                  onClick={closeMyBookingEdit}
                  className="cursor-pointer text-2xl font-bold text-gray-600"
                >
                  ×
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {isMyBookingEndTimeOnlyEdit && (
                  <div className="rounded-md bg-[#fff8db] px-4 py-3 text-sm font-medium text-[#7a5d00] md:col-span-2">
                    이용이 시작된 승인 예약은 종료 시간만 수정할 수 있습니다.
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    시설
                  </label>
                  <select
                    value={myBookingForm.facility}
                    onChange={(e) =>
                      setMyBookingForm((prev) => ({
                        ...prev,
                        facility: e.target.value,
                        equipment: [],
                        hasExternalVisitors: dynamicFacilityGroups["회의공간"].includes(
                          e.target.value
                        )
                          ? false
                          : prev.hasExternalVisitors,
                      }))
                    }
                    disabled={isMyBookingEndTimeOnlyEdit}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  >
                    {facilityOptions.map((facility) => (
                      <option key={facility} value={facility}>
                        {facility}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    날짜
                  </label>
                  <input
                    type="date"
                    value={myBookingForm.date}
                    onChange={(e) =>
                      setMyBookingForm((prev) => ({
                        ...prev,
                        date: e.target.value,
                      }))
                    }
                    disabled={isMyBookingEndTimeOnlyEdit}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    시작
                  </label>
                  <select
                    value={myBookingForm.startTime}
                    onChange={(e) =>
                      setMyBookingForm((prev) => ({
                        ...prev,
                        startTime: e.target.value,
                      }))
                    }
                    disabled={isMyBookingEndTimeOnlyEdit}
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
                    value={myBookingForm.endTime}
                    onChange={(e) =>
                      setMyBookingForm((prev) => ({
                        ...prev,
                        endTime: e.target.value,
                      }))
                    }
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  >
                    {availableMyBookingEndHours.map((hour) => (
                      <option key={hour} value={hour}>
                        {hour}
                      </option>
                    ))}
                  </select>
                </div>

                {myBookingEquipmentDefinitions.length > 0 && (
                  <div className="md:col-span-2">
                    <label className="mb-2 block text-sm font-bold text-black">
                      {isMyBookingOsFacility ? "운영체제 선택" : "장비 선택"}
                    </label>
                    <div className="max-h-64 overflow-y-auto rounded-md border border-gray-300 bg-white">
                      <EquipmentSelector
                        definitions={myBookingEquipmentDefinitions}
                        selected={myBookingForm.equipment}
                        onChange={(next) =>
                          setMyBookingForm((prev) => ({
                            ...prev,
                            equipment: next,
                          }))
                        }
                        disabled={isMyBookingEndTimeOnlyEdit}
                        inputName="my-booking-equipment"
                      />
                    </div>

                    {isMyBookingStudioEquipmentFacility && (
                      <p className="mt-2 text-xs text-gray-500">
                        * &apos;시설 내 장비 미사용&apos; 선택 시 &apos;외부 개인 장비 반입&apos; 외 다른 장비는 함께 선택할 수 없습니다.
                      </p>
                    )}
                  </div>
                )}

                {myBookingSelectedFacility?.category !== "회의공간" && (
                  <div className="md:col-span-2 rounded-xl border border-[#e7e2f4] bg-[#f7f5fc] px-4 py-3 text-sm text-gray-700">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={myBookingForm.hasExternalVisitors}
                        disabled={isMyBookingEndTimeOnlyEdit}
                        onChange={(e) =>
                          setMyBookingForm((prev) => ({
                            ...prev,
                            hasExternalVisitors: e.target.checked,
                          }))
                        }
                        className="mt-1"
                      />
                      <span>
                        외부 출입 인원이 있습니다.
                        <span className="mt-1 block text-xs text-gray-500">
                          외부 출입 인원이 있는 경우 예약 후 내 예약 관리에서
                          &apos;출입 명단 제출&apos; 버튼을 눌러 명단을 제출해 주세요.
                        </span>
                      </span>
                    </label>
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    인원수
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={myBookingForm.peopleCount}
                    onChange={(e) =>
                      setMyBookingForm((prev) => ({
                        ...prev,
                        peopleCount: e.target.value.replace(/[^0-9]/g, ""),
                      }))
                    }
                    disabled={isMyBookingEndTimeOnlyEdit}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-bold text-black">
                    이용목적
                  </label>
                  <input
                    type="text"
                    value={myBookingForm.purpose}
                    onChange={(e) =>
                      setMyBookingForm((prev) => ({
                        ...prev,
                        purpose: e.target.value,
                      }))
                    }
                    disabled={isMyBookingEndTimeOnlyEdit}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  />
                </div>
              </div>

              <div className="mt-6 flex gap-2">
                <button
                  onClick={closeMyBookingEdit}
                  disabled={isSavingMyBooking}
                  className="w-full cursor-pointer rounded-md border border-gray-300 py-2 font-bold text-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  닫기
                </button>
                <button
                  onClick={() => void handleSaveMyBookingEdit()}
                  disabled={isSavingMyBooking}
                  className="w-full cursor-pointer rounded-md bg-[#8e7cc3] py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSavingMyBooking ? "저장 중..." : "수정 저장"}
                </button>
              </div>
            </div>
          </div>
        )}

        <FacilityDetailModal
          isOpen={isFacilityDetailOpen}
          title={reservationSelectedFacility?.name ?? reservationFacility}
          categoryLabel={reservationFacilityDetailGroupLabel}
          maxCapacity={reservationSelectedFacility?.maxCapacity ?? 0}
          imageDataUrl={reservationSelectedFacility?.imageDataUrl ?? ""}
          description={reservationSelectedFacility?.description ?? ""}
          equipmentLabels={reservationFacilityEquipmentLabels}
          showEquipmentSection={
            !isMeetingSpaceReservation && shouldShowEquipmentSection
          }
          onClose={() => setIsFacilityDetailOpen(false)}
        />

        {visitorRosterBooking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-4">
            <div className="max-h-[90vh] w-full max-w-[720px] overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_10px_25px_rgba(0,0,0,0.18)]">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-black">출입 명단 제출</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {visitorRosterBooking.facility} / {visitorRosterBooking.bookingDate}
                  </p>
                </div>
                <button
                  onClick={closeVisitorRosterModal}
                  disabled={isSavingVisitorRoster}
                  className="cursor-pointer text-2xl font-bold text-gray-600 disabled:cursor-not-allowed disabled:opacity-60"
                  aria-label="출입 명단 제출 창 닫기"
                >
                  ×
                </button>
              </div>

              <div className="rounded-xl border border-[#e7e2f4] bg-[#f7f5fc] px-4 py-3 text-sm text-gray-700">
                외부 출입 인원이 있는 경우 출입자 성함과 연락처를 제출해 주세요.
              </div>

              <div className="mt-4 space-y-3">
                {visitorRosterRows.map((entry, index) => (
                  <div
                    key={`visitor-row-${index}`}
                    className="grid gap-2 rounded-xl border border-gray-200 bg-white p-3 md:grid-cols-[1fr_1fr_auto]"
                  >
                    <div>
                      <label className="mb-2 block text-sm font-bold text-black">
                        성함
                      </label>
                      <input
                        type="text"
                        value={entry.name}
                        disabled={isSavingVisitorRoster}
                        onChange={(e) =>
                          handleVisitorRosterRowChange(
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
                        disabled={isSavingVisitorRoster}
                        onChange={(e) =>
                          handleVisitorRosterRowChange(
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
                        onClick={() => removeVisitorRosterRow(index)}
                        disabled={isSavingVisitorRoster}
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
                  onClick={addVisitorRosterRow}
                  disabled={isSavingVisitorRoster}
                  className="cursor-pointer rounded-md border border-[#8e7cc3] px-4 py-2 text-sm font-bold text-[#8e7cc3] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  인원 추가하기
                </button>
              </div>

              <div className="mt-6 flex gap-2">
                <button
                  onClick={closeVisitorRosterModal}
                  disabled={isSavingVisitorRoster}
                  className="w-full cursor-pointer rounded-md border border-gray-300 py-2 font-bold text-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  닫기
                </button>
                <button
                  onClick={() => void handleSaveVisitorRoster()}
                  disabled={isSavingVisitorRoster}
                  className="w-full cursor-pointer rounded-md bg-[#8e7cc3] py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSavingVisitorRoster ? "제출 중..." : "명단 제출"}
                </button>
              </div>
            </div>
          </div>
        )}

        {isProfileModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-4">
            <div className="w-full max-w-[480px] rounded-2xl bg-white p-6 shadow-[0_10px_25px_rgba(0,0,0,0.18)]">
              <div className="mb-5 flex items-center justify-between">
                <h3 className="text-lg font-bold text-black">내 정보 관리</h3>
                <button
                  onClick={closeProfileModal}
                  className="cursor-pointer text-2xl font-bold text-gray-600"
                >
                  ×
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    이메일 주소
                  </label>
                  <input
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    휴대폰 번호
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(formatMobilePhone(e.target.value))}
                    placeholder="010-0000-0000"
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  />
                </div>
              </div>

              <div className="mt-6 flex gap-2">
                <button
                  onClick={closeProfileModal}
                  disabled={isSavingProfile}
                  className="w-full cursor-pointer rounded-md border border-gray-300 py-2 font-bold text-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  닫기
                </button>
                <button
                  onClick={() => void handleSaveProfile()}
                  disabled={isSavingProfile}
                  className="w-full cursor-pointer rounded-md bg-[#8e7cc3] py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSavingProfile ? "저장 중..." : "정보 저장"}
                </button>
              </div>
            </div>
          </div>
        )}

        {isProductionNoticeOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-4">
            <div className="w-full max-w-[560px] rounded-2xl bg-white p-6 shadow-[0_10px_25px_rgba(0,0,0,0.18)]">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold text-black">
                  {PRODUCTION_FACILITY_NOTICE_TITLE}
                </h3>
                <button
                  onClick={closeReservationNotices}
                  className="cursor-pointer text-2xl font-bold text-gray-600"
                  aria-label="제작지원시설 이용 안내 닫기"
                >
                  ×
                </button>
              </div>

              <div className="rounded-xl border border-[#ece7f6] bg-[#faf8ff] p-4 text-sm leading-7 whitespace-pre-line text-gray-700">
                {PRODUCTION_FACILITY_NOTICE_TEXT}
              </div>

              <div className="mt-6 flex gap-2">
                <button
                  onClick={closeReservationNotices}
                  className="w-full cursor-pointer rounded-md border border-gray-300 py-2 font-bold text-black"
                >
                  닫기
                </button>
                <button
                  onClick={handleConfirmProductionNotice}
                  className="w-full cursor-pointer rounded-md bg-[#8e7cc3] py-2 font-bold text-white"
                >
                  확인
                </button>
              </div>
            </div>
          </div>
        )}

        {isCommonNoticeOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-4">
            <div className="w-full max-w-[760px] rounded-2xl bg-white p-6 shadow-[0_10px_25px_rgba(0,0,0,0.18)]">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold text-black">
                  {COMMON_RESERVATION_NOTICE_TITLE}
                </h3>
                <button
                  onClick={closeReservationNotices}
                  className="cursor-pointer text-2xl font-bold text-gray-600"
                  aria-label="시설 이용 규정 안내 닫기"
                >
                  ×
                </button>
              </div>

              <div className="max-h-[52vh] overflow-y-auto rounded-xl border border-gray-200 bg-[#fafafa] p-4 text-sm leading-7 whitespace-pre-line text-gray-700">
                {COMMON_RESERVATION_NOTICE_TEXT}
              </div>

              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-[#e7e2f4] bg-[#f7f5fc] px-4 py-3 text-sm text-black">
                <input
                  type="checkbox"
                  checked={isReservationAgreementChecked}
                  onChange={(e) =>
                    setIsReservationAgreementChecked(e.target.checked)
                  }
                  className="mt-1"
                />
                <span>{COMMON_RESERVATION_NOTICE_CHECKBOX}</span>
              </label>

              <div className="mt-6 flex gap-2">
                <button
                  onClick={handleDisagreeCommonNotice}
                  disabled={isSubmittingReservation}
                  className="w-full cursor-pointer rounded-md border border-gray-300 py-2 font-bold text-black disabled:cursor-not-allowed disabled:opacity-60"
                >
                  동의하지 않음
                </button>
                <button
                  onClick={() => void handleAgreeCommonNotice()}
                  disabled={
                    isSubmittingReservation || !isReservationAgreementChecked
                  }
                  className="w-full cursor-pointer rounded-md bg-[#8e7cc3] py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmittingReservation ? "처리 중..." : "동의 후 예약 진행"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f9f9fb] p-5">
      {!showRegister ? (
        <div className="w-full max-w-[420px] rounded-2xl bg-white p-8 shadow-[0_10px_25px_rgba(0,0,0,0.1)]">
          <h1 className="mb-8 text-center text-xl font-bold text-[#674ea7]">
            뉴콘텐츠기업지원센터 시설 예약
          </h1>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleLogin();
            }}
          >
          <div className="mb-4">
            <label className="mb-2 block text-sm font-bold text-black">
              이메일 주소
            </label>
            <input
              type="email"
              placeholder="example@center.com"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-black placeholder:text-[#CFCFCF] outline-none"
            />
          </div>

          <div className="mb-6">
            <label className="mb-2 block text-sm font-bold text-black">
              연락처
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                placeholder="010"
                value={loginPhone1}
                onChange={(e) =>
                  handlePhoneChange(e.target.value, 3, setLoginPhone1)
                }
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-black placeholder:text-[#CFCFCF] outline-none"
              />
              <span>-</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="0000"
                value={loginPhone2}
                onChange={(e) =>
                  handlePhoneChange(e.target.value, 4, setLoginPhone2)
                }
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-black placeholder:text-[#CFCFCF] outline-none"
              />
              <span>-</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="0000"
                value={loginPhone3}
                onChange={(e) =>
                  handlePhoneChange(e.target.value, 4, setLoginPhone3)
                }
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-black placeholder:text-[#CFCFCF] outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoggingIn}
            className="mb-4 w-full cursor-pointer rounded-md bg-[#8e7cc3] py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoggingIn ? "로그인 중..." : "로그인"}
          </button>

          </form>

          <p className="text-center text-sm text-gray-700">
            아직 회원이 아니신가요?{" "}
            <button
              type="button"
              onClick={() => setShowRegister(true)}
              className="cursor-pointer font-bold text-[#8e7cc3]"
            >
              회원가입
            </button>
          </p>

          <p
            role="link"
            tabIndex={0}
            onClick={() => {
              window.location.href = "/admin";
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                window.location.href = "/admin";
              }
            }}
            className="mt-6 cursor-pointer text-right text-xs text-gray-500 underline-offset-2 hover:text-[#8e7cc3] hover:underline"
          >
            센터 관리자 로그인
          </p>

          <div className="mt-5 rounded-xl border border-[#e7e2f4] bg-[#f7f5fc] px-4 py-3 text-sm text-gray-700">
            <p className="font-bold text-[#674ea7]">문의 전화</p>
            <p className="mt-1">시설운영사무국 : 02)6291-7007</p>
            <p>안내데스크 : 02)6291-7000</p>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-[420px] rounded-2xl bg-white p-8 shadow-[0_10px_25px_rgba(0,0,0,0.1)]">
          <h1 className="mb-8 text-center text-xl font-bold text-[#674ea7]">
            회원가입
          </h1>

          <div className="mb-4">
            <label className="mb-2 block text-sm font-bold text-black">
              기업명
            </label>
            <select
              value={selectedCompany}
              onChange={(e) => setSelectedCompany(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
            >
              <option value="선택하세요">선택하세요</option>
              {companyOptions.map((company) => (
                <option key={company} value={company}>
                  {company}
                </option>
              ))}
              <option value="기타">기타</option>
            </select>
          </div>

          {selectedCompany === "기타" && (
            <div className="mb-4">
              <label className="mb-2 block text-sm font-bold text-black">
                기업명 직접 입력
              </label>
              <input
                type="text"
                placeholder="기업명을 입력해 주세요"
                value={registerCompanyDirect}
                onChange={(e) => setRegisterCompanyDirect(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-black placeholder:text-[#CFCFCF] outline-none"
              />
            </div>
          )}

          <div className="mb-4">
            <label className="mb-2 block text-sm font-bold text-black">
              성함
            </label>
            <input
              type="text"
              placeholder="이름을 입력해 주세요"
              value={registerName}
              onChange={(e) => setRegisterName(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-black placeholder:text-[#CFCFCF] outline-none"
            />
          </div>

          <div className="mb-4">
            <label className="mb-2 block text-sm font-bold text-black">
              이메일 주소
            </label>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_132px]">
              <input
                type="email"
                placeholder="example@center.com"
                value={registerEmail}
                onChange={(e) => setRegisterEmail(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-black placeholder:text-[#CFCFCF] outline-none"
              />
              <button
                type="button"
                onClick={() => void handleSendRegisterVerificationCode()}
                disabled={
                  isSendingRegisterVerificationCode || isRegisterEmailVerified
                }
                className={`cursor-pointer rounded-md px-3 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60 ${
                  isRegisterEmailVerified ? "bg-[#2f9e44]" : "bg-[#0d6efd]"
                }`}
              >
                {isRegisterEmailVerified
                  ? "인증 완료"
                  : isSendingRegisterVerificationCode
                    ? "발송 중..."
                    : sentRegisterVerificationTarget ===
                          currentRegisterVerificationTarget &&
                        currentRegisterVerificationTarget
                      ? "재발송"
                      : "인증코드 발송"}
              </button>
            </div>

            {sentRegisterVerificationTarget === currentRegisterVerificationTarget &&
              currentRegisterVerificationTarget && (
                <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_108px]">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="6자리 인증코드"
                    value={registerVerificationCode}
                    onChange={(e) =>
                      setRegisterVerificationCode(
                        e.target.value.replace(/[^0-9]/g, "").slice(0, 6)
                      )
                    }
                    disabled={isRegisterEmailVerified}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black placeholder:text-[#CFCFCF] outline-none disabled:cursor-not-allowed disabled:bg-gray-100"
                  />
                  <button
                    type="button"
                    onClick={() => void handleVerifyRegisterEmail()}
                    disabled={
                      isCheckingRegisterVerificationCode || isRegisterEmailVerified
                    }
                    className="cursor-pointer rounded-md bg-[#8e7cc3] px-3 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isCheckingRegisterVerificationCode
                      ? "확인 중..."
                      : "인증 확인"}
                  </button>
                </div>
              )}

            {sentRegisterVerificationTarget === currentRegisterVerificationTarget &&
              currentRegisterVerificationTarget &&
              !isRegisterEmailVerified && (
                <p className="mt-2 text-xs text-gray-500">
                  이메일로 발송된 6자리 인증코드를 10분 내에 입력해 주세요.
                </p>
              )}

            {isRegisterEmailVerified && (
              <p className="mt-2 text-xs font-bold text-[#2f9e44]">
                이메일 인증이 완료되었습니다.
              </p>
            )}
          </div>

          <div className="mb-6">
            <label className="mb-2 block text-sm font-bold text-black">
              연락처
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={3}
                placeholder="010"
                value={registerPhone1}
                onChange={(e) =>
                  handlePhoneChange(e.target.value, 3, setRegisterPhone1)
                }
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-black placeholder:text-[#CFCFCF] outline-none"
              />
              <span>-</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="0000"
                value={registerPhone2}
                onChange={(e) =>
                  handlePhoneChange(e.target.value, 4, setRegisterPhone2)
                }
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-black placeholder:text-[#CFCFCF] outline-none"
              />
              <span>-</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="0000"
                value={registerPhone3}
                onChange={(e) =>
                  handlePhoneChange(e.target.value, 4, setRegisterPhone3)
                }
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-center text-black placeholder:text-[#CFCFCF] outline-none"
              />
            </div>
          </div>

          <button
            onClick={handleRegister}
            disabled={isRegistering || !isRegisterEmailVerified}
            className="mb-4 w-full cursor-pointer rounded-md bg-[#8e7cc3] py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRegistering ? "가입 중..." : "가입 완료"}
          </button>

          {!isRegisterEmailVerified && (
            <p className="-mt-1 mb-4 text-center text-xs text-gray-500">
              이메일 인증을 완료해야 회원가입이 가능합니다.
            </p>
          )}

          <p className="text-center text-sm text-gray-700">
            <button
              type="button"
              onClick={() => {
                resetRegisterForm();
                setShowRegister(false);
              }}
              className="cursor-pointer font-bold text-[#8e7cc3]"
            >
              돌아가기
            </button>
          </p>
        </div>
      )}
    </main>
  );
}
