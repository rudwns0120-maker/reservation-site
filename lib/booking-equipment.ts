import {
  DEFAULT_SITE_CONFIG,
  getFacilityByName,
  getFacilityEquipmentDefinitionsByName,
  type FacilityEquipmentDefinition,
  type FacilityEquipmentMode,
} from "@/lib/site-config";

export const NONE_EQUIP = "시설 내 장비 미사용";
export const EXTERNAL_EQUIP = "외부 개인 장비 반입";
export const VALID_OS = ["Window", "Mac"] as const;

export const VISITOR_FLAG_TOKEN = "__meta__:has_external_visitors";
export const VISITOR_ENTRY_PREFIX = "__visitor__:";
export const VISITOR_REMINDER_PREFIX = "__meta__:visitor_reminder_sent:";
export const TELEGRAM_REMINDER_PREFIX = "__meta__:telegram_reminder_sent:";

export type VisitorEntry = {
  name: string;
  phone: string;
};

export type ParsedBookingEquipment = {
  actualEquipment: string[];
  hasExternalVisitors: boolean;
  visitorRoster: VisitorEntry[];
  sentVisitorReminderDates: string[];
  sentTelegramReminderKeys: string[];
};

export const EQUIPMENT_OPTIONS_BY_FACILITY = Object.fromEntries(
  DEFAULT_SITE_CONFIG.facilities.map((facility) => [
    facility.name,
    getFacilityEquipmentDefinitionsByName(DEFAULT_SITE_CONFIG, facility.name).map(
      (item) => item.label
    ),
  ])
) as Record<string, string[]>;

function normalizePhone(value: string) {
  const digits = String(value || "")
    .replace(/[^0-9]/g, "")
    .slice(0, 11);

  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

function encodeVisitorEntry(entry: VisitorEntry) {
  return `${VISITOR_ENTRY_PREFIX}${encodeURIComponent(entry.name)}|${encodeURIComponent(entry.phone)}`;
}

function decodeVisitorEntry(value: string): VisitorEntry | null {
  if (!value.startsWith(VISITOR_ENTRY_PREFIX)) {
    return null;
  }

  const raw = value.slice(VISITOR_ENTRY_PREFIX.length);
  const [name = "", phone = ""] = raw.split("|");

  return {
    name: decodeURIComponent(name || "").trim(),
    phone: normalizePhone(decodeURIComponent(phone || "").trim()),
  };
}

function getDefaultEquipmentDefinitions(facility: string) {
  return getFacilityEquipmentDefinitionsByName(DEFAULT_SITE_CONFIG, facility);
}

function getDefaultFacilityEquipmentMode(
  facility: string
): FacilityEquipmentMode {
  return getFacilityByName(DEFAULT_SITE_CONFIG, facility)?.equipmentMode ?? "none";
}

export function getEquipmentCount(selected: string[], label: string) {
  return selected.filter((item) => item === label).length;
}

export function setEquipmentQuantity(
  selected: string[],
  label: string,
  quantity: number
) {
  const base = selected.filter((item) => item !== label);

  if (label === NONE_EQUIP) {
    const keepExternal = base.includes(EXTERNAL_EQUIP);

    if (quantity > 0) {
      return keepExternal ? [NONE_EQUIP, EXTERNAL_EQUIP] : [NONE_EQUIP];
    }

    return base.filter((item) => item !== NONE_EQUIP);
  }

  if (label === EXTERNAL_EQUIP) {
    return quantity > 0
      ? [...base, EXTERNAL_EQUIP]
      : base.filter((item) => item !== EXTERNAL_EQUIP);
  }

  const withoutNone = base.filter((item) => item !== NONE_EQUIP);

  if (quantity <= 0) {
    return withoutNone;
  }

  return [...withoutNone, ...Array.from({ length: quantity }, () => label)];
}

export function parseBookingEquipment(
  equipment: string[] | null | undefined
): ParsedBookingEquipment {
  const actualEquipment: string[] = [];
  let hasExternalVisitors = false;
  const visitorRoster: VisitorEntry[] = [];
  const sentVisitorReminderDates: string[] = [];
  const sentTelegramReminderKeys: string[] = [];

  for (const item of equipment ?? []) {
    if (item === VISITOR_FLAG_TOKEN) {
      hasExternalVisitors = true;
      continue;
    }

    if (item.startsWith(VISITOR_REMINDER_PREFIX)) {
      const reminderDate = item.slice(VISITOR_REMINDER_PREFIX.length).trim();
      if (reminderDate) {
        sentVisitorReminderDates.push(reminderDate);
      }
      continue;
    }

    if (item.startsWith(TELEGRAM_REMINDER_PREFIX)) {
      const reminderKey = item.slice(TELEGRAM_REMINDER_PREFIX.length).trim();
      if (reminderKey) {
        sentTelegramReminderKeys.push(reminderKey);
      }
      continue;
    }

    if (item.startsWith(VISITOR_ENTRY_PREFIX)) {
      const entry = decodeVisitorEntry(item);
      if (entry && entry.name && entry.phone) {
        visitorRoster.push(entry);
      }
      continue;
    }

    actualEquipment.push(item);
  }

  return {
    actualEquipment,
    hasExternalVisitors,
    visitorRoster,
    sentVisitorReminderDates,
    sentTelegramReminderKeys,
  };
}

export function composeBookingEquipment(params: {
  actualEquipment: string[];
  hasExternalVisitors?: boolean;
  visitorRoster?: VisitorEntry[];
  sentVisitorReminderDates?: string[];
  sentTelegramReminderKeys?: string[];
}) {
  const actualEquipment = params.actualEquipment.filter(Boolean);
  const visitorRoster = (params.visitorRoster ?? [])
    .map((entry) => ({
      name: String(entry.name || "").trim(),
      phone: normalizePhone(entry.phone),
    }))
    .filter((entry) => entry.name && /^\d{3}-\d{4}-\d{4}$/.test(entry.phone));

  const result = [...actualEquipment];

  if (params.hasExternalVisitors) {
    result.push(VISITOR_FLAG_TOKEN);
  }

  for (const entry of visitorRoster) {
    result.push(encodeVisitorEntry(entry));
  }

  const sentVisitorReminderDates = Array.from(
    new Set(
      (params.sentVisitorReminderDates ?? [])
        .map((value) => String(value || "").trim())
        .filter(Boolean)
    )
  );

  for (const reminderDate of sentVisitorReminderDates) {
    result.push(`${VISITOR_REMINDER_PREFIX}${reminderDate}`);
  }

  const sentTelegramReminderKeys = Array.from(
    new Set(
      (params.sentTelegramReminderKeys ?? [])
        .map((value) => String(value || "").trim())
        .filter(Boolean)
    )
  );

  for (const reminderKey of sentTelegramReminderKeys) {
    result.push(`${TELEGRAM_REMINDER_PREFIX}${reminderKey}`);
  }

  return result;
}

export function validateEquipmentSelection(
  facility: string,
  equipment: string[],
  options?: {
    equipmentMode?: FacilityEquipmentMode;
    equipmentDefinitions?: FacilityEquipmentDefinition[];
  }
): string | null {
  const equipmentMode =
    options?.equipmentMode ?? getDefaultFacilityEquipmentMode(facility);
  const equipmentDefinitions =
    options?.equipmentDefinitions ?? getDefaultEquipmentDefinitions(facility);

  if (equipmentMode === "none" || equipmentDefinitions.length === 0) {
    return null;
  }

  const labels = new Set(equipmentDefinitions.map((definition) => definition.label));

  for (const item of equipment) {
    if (!labels.has(item)) {
      return "장비 선택값을 확인해 주세요.";
    }
  }

  if (equipmentMode === "single") {
    if (equipment.length !== 1) {
      return "장비는 하나만 선택해 주세요.";
    }
  }

  if (equipmentMode === "quantity" && equipment.length === 0) {
    return "장비를 1개 이상 선택해 주세요.";
  }

  if (equipmentMode === "quantity" && equipment.includes(NONE_EQUIP)) {
    const invalidItemExists = equipment.some(
      (item) => item !== NONE_EQUIP && item !== EXTERNAL_EQUIP
    );

    if (invalidItemExists) {
      return "'시설 내 장비 미사용' 선택 시 '외부 개인 장비 반입' 외 다른 장비는 함께 선택할 수 없습니다.";
    }
  }

  for (const definition of equipmentDefinitions) {
    if (getEquipmentCount(equipment, definition.label) > definition.maxQuantity) {
      return `${definition.label} 선택 수량이 허용 범위를 초과했습니다.`;
    }

    if (definition.inputType === "radio" && getEquipmentCount(equipment, definition.label) > 1) {
      return "장비는 하나만 선택해 주세요.";
    }
  }

  return null;
}

export function formatEquipmentSummary(equipment: string[] | null | undefined) {
  const { actualEquipment } = parseBookingEquipment(equipment);

  if (actualEquipment.length === 0) {
    return "-";
  }

  const counts = new Map<string, number>();

  for (const item of actualEquipment) {
    counts.set(item, (counts.get(item) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([label, count]) => {
      const option =
        DEFAULT_SITE_CONFIG.equipments.find((item) => item.label === label) ?? null;

      if (!option || option.maxQuantity === 1) {
        return label;
      }

      return `${label} ${count}${option.unit}`;
    })
    .join(", ");
}
