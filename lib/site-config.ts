export const FACILITY_CATEGORY_OPTIONS = [
  "회의공간",
  "제작지원시설_스튜디오",
  "제작지원시설_편집실",
] as const;

export const FACILITY_EQUIPMENT_MODE_OPTIONS = [
  "none",
  "checkbox",
  "quantity",
  "single",
] as const;

export const EQUIPMENT_INPUT_TYPE_OPTIONS = [
  "checkbox",
  "select",
  "radio",
] as const;

export const EQUIPMENT_UNIT_OPTIONS = ["개", "대", "건"] as const;

export type FacilityCategory = (typeof FACILITY_CATEGORY_OPTIONS)[number];
export type FacilityEquipmentMode =
  (typeof FACILITY_EQUIPMENT_MODE_OPTIONS)[number];
export type EquipmentInputType = (typeof EQUIPMENT_INPUT_TYPE_OPTIONS)[number];
export type EquipmentUnit = (typeof EQUIPMENT_UNIT_OPTIONS)[number];

export type FacilityConfig = {
  id: string;
  name: string;
  category: FacilityCategory;
  maxCapacity: number;
  imageDataUrl: string;
  description: string;
  equipmentMode: FacilityEquipmentMode;
  sortOrder: number;
};

export type EquipmentConfig = {
  id: string;
  facilityId: string;
  label: string;
  maxQuantity: number;
  unit: EquipmentUnit;
  inputType: EquipmentInputType;
  showInFacilityDetail: boolean;
  sortOrder: number;
};

export type SiteConfigData = {
  facilities: FacilityConfig[];
  equipments: EquipmentConfig[];
};

export type FacilityEquipmentDefinition = {
  id: string;
  label: string;
  maxQuantity: number;
  unit: EquipmentUnit;
  inputType: EquipmentInputType;
  showInFacilityDetail: boolean;
};

function getDefaultEquipmentDetailVisibility(label: string) {
  return (
    label !== "시설 내 장비 미사용" && label !== "외부 개인 장비 반입"
  );
}

export const DEFAULT_SITE_CONFIG: SiteConfigData = {
  facilities: [
    {
      id: "facility-meeting-1",
      name: "소회의실1",
      category: "회의공간",
      maxCapacity: 6,
      imageDataUrl: "",
      description: "",
      equipmentMode: "none",
      sortOrder: 10,
    },
    {
      id: "facility-meeting-2",
      name: "소회의실2",
      category: "회의공간",
      maxCapacity: 6,
      imageDataUrl: "",
      description: "",
      equipmentMode: "none",
      sortOrder: 20,
    },
    {
      id: "facility-meeting-3",
      name: "중회의실1",
      category: "회의공간",
      maxCapacity: 8,
      imageDataUrl: "",
      description: "",
      equipmentMode: "none",
      sortOrder: 30,
    },
    {
      id: "facility-meeting-4",
      name: "중회의실2",
      category: "회의공간",
      maxCapacity: 8,
      imageDataUrl: "",
      description: "",
      equipmentMode: "none",
      sortOrder: 40,
    },
    {
      id: "facility-meeting-5",
      name: "대회의실",
      category: "회의공간",
      maxCapacity: 12,
      imageDataUrl: "",
      description: "",
      equipmentMode: "none",
      sortOrder: 50,
    },
    {
      id: "facility-studio-1",
      name: "다목적 스튜디오",
      category: "제작지원시설_스튜디오",
      maxCapacity: 10,
      imageDataUrl: "",
      description: "",
      equipmentMode: "quantity",
      sortOrder: 60,
    },
    {
      id: "facility-studio-2",
      name: "녹음 스튜디오",
      category: "제작지원시설_스튜디오",
      maxCapacity: 4,
      imageDataUrl: "",
      description: "",
      equipmentMode: "none",
      sortOrder: 70,
    },
    {
      id: "facility-studio-3",
      name: "360° 스튜디오",
      category: "제작지원시설_스튜디오",
      maxCapacity: 6,
      imageDataUrl: "",
      description: "",
      equipmentMode: "none",
      sortOrder: 80,
    },
    {
      id: "facility-studio-4",
      name: "세미나실",
      category: "제작지원시설_스튜디오",
      maxCapacity: 20,
      imageDataUrl: "",
      description: "",
      equipmentMode: "quantity",
      sortOrder: 90,
    },
    {
      id: "facility-edit-1",
      name: "영상편집실1",
      category: "제작지원시설_편집실",
      maxCapacity: 2,
      imageDataUrl: "",
      description: "",
      equipmentMode: "none",
      sortOrder: 100,
    },
    {
      id: "facility-edit-2",
      name: "영상편집실2",
      category: "제작지원시설_편집실",
      maxCapacity: 2,
      imageDataUrl: "",
      description: "",
      equipmentMode: "single",
      sortOrder: 110,
    },
    {
      id: "facility-edit-3",
      name: "랜더링실",
      category: "제작지원시설_편집실",
      maxCapacity: 2,
      imageDataUrl: "",
      description: "",
      equipmentMode: "single",
      sortOrder: 120,
    },
  ],
  equipments: [
    {
      id: "equip-studio-1",
      facilityId: "facility-studio-1",
      label: "시설 내 장비 미사용",
      maxQuantity: 1,
      unit: "개",
      inputType: "checkbox",
      showInFacilityDetail: false,
      sortOrder: 10,
    },
    {
      id: "equip-studio-2",
      facilityId: "facility-studio-1",
      label: "외부 개인 장비 반입",
      maxQuantity: 1,
      unit: "개",
      inputType: "checkbox",
      showInFacilityDetail: false,
      sortOrder: 20,
    },
    {
      id: "equip-studio-3",
      facilityId: "facility-studio-1",
      label: "[마이크] Shotgun Microphone (MKH416)",
      maxQuantity: 2,
      unit: "대",
      inputType: "select",
      showInFacilityDetail: true,
      sortOrder: 30,
    },
    {
      id: "equip-studio-4",
      facilityId: "facility-studio-1",
      label: "[마이크] Wireless Microphone (SONY UWP-D21)",
      maxQuantity: 2,
      unit: "대",
      inputType: "select",
      showInFacilityDetail: true,
      sortOrder: 40,
    },
    {
      id: "equip-studio-5",
      facilityId: "facility-studio-1",
      label: "[카메라] 미러리스 카메라-1 (SONY α7SⅡ)",
      maxQuantity: 2,
      unit: "대",
      inputType: "select",
      showInFacilityDetail: true,
      sortOrder: 50,
    },
    {
      id: "equip-studio-6",
      facilityId: "facility-studio-1",
      label: "[카메라] 시네마 라인 SONY PXW-FX9K",
      maxQuantity: 2,
      unit: "대",
      inputType: "select",
      showInFacilityDetail: true,
      sortOrder: 60,
    },
    {
      id: "equip-studio-7",
      facilityId: "facility-studio-1",
      label: "[기타] 트라이포드",
      maxQuantity: 2,
      unit: "개",
      inputType: "select",
      showInFacilityDetail: true,
      sortOrder: 70,
    },
    {
      id: "equip-seminar-1",
      facilityId: "facility-studio-4",
      label: "시설 내 장비 미사용",
      maxQuantity: 1,
      unit: "개",
      inputType: "checkbox",
      showInFacilityDetail: false,
      sortOrder: 10,
    },
    {
      id: "equip-seminar-2",
      facilityId: "facility-studio-4",
      label: "외부 개인 장비 반입",
      maxQuantity: 1,
      unit: "개",
      inputType: "checkbox",
      showInFacilityDetail: false,
      sortOrder: 20,
    },
    {
      id: "equip-seminar-3",
      facilityId: "facility-studio-4",
      label: "무선 마이크",
      maxQuantity: 1,
      unit: "대",
      inputType: "select",
      showInFacilityDetail: true,
      sortOrder: 30,
    },
    {
      id: "equip-seminar-4",
      facilityId: "facility-studio-4",
      label: "유선 마이크",
      maxQuantity: 2,
      unit: "대",
      inputType: "select",
      showInFacilityDetail: true,
      sortOrder: 40,
    },
    {
      id: "equip-seminar-5",
      facilityId: "facility-studio-4",
      label: "오디오 연결 (노트북 등 장비 개별 지참)",
      maxQuantity: 1,
      unit: "건",
      inputType: "checkbox",
      showInFacilityDetail: true,
      sortOrder: 50,
    },
    {
      id: "equip-edit-1",
      facilityId: "facility-edit-2",
      label: "Window",
      maxQuantity: 1,
      unit: "개",
      inputType: "radio",
      showInFacilityDetail: true,
      sortOrder: 10,
    },
    {
      id: "equip-edit-2",
      facilityId: "facility-edit-2",
      label: "Mac",
      maxQuantity: 1,
      unit: "개",
      inputType: "radio",
      showInFacilityDetail: true,
      sortOrder: 20,
    },
    {
      id: "equip-render-1",
      facilityId: "facility-edit-3",
      label: "Window",
      maxQuantity: 1,
      unit: "개",
      inputType: "radio",
      showInFacilityDetail: true,
      sortOrder: 10,
    },
    {
      id: "equip-render-2",
      facilityId: "facility-edit-3",
      label: "Mac",
      maxQuantity: 1,
      unit: "개",
      inputType: "radio",
      showInFacilityDetail: true,
      sortOrder: 20,
    },
  ],
};

export function sortFacilities(facilities: FacilityConfig[]) {
  return [...facilities].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function sortEquipments(equipments: EquipmentConfig[]) {
  return [...equipments].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getFacilityDisplayGroup(category: FacilityCategory) {
  return category === "회의공간" ? "회의공간" : "제작지원시설";
}

export function buildFacilityGroups(config: SiteConfigData) {
  const facilities = sortFacilities(config.facilities);

  return {
    회의공간: facilities
      .filter((facility) => facility.category === "회의공간")
      .map((facility) => facility.name),
    제작지원시설_스튜디오: facilities
      .filter((facility) => facility.category === "제작지원시설_스튜디오")
      .map((facility) => facility.name),
    제작지원시설_편집실: facilities
      .filter((facility) => facility.category === "제작지원시설_편집실")
      .map((facility) => facility.name),
  };
}

export function getFacilityByName(config: SiteConfigData, facilityName: string) {
  return config.facilities.find((facility) => facility.name === facilityName) ?? null;
}

export function getFacilityById(config: SiteConfigData, facilityId: string) {
  return config.facilities.find((facility) => facility.id === facilityId) ?? null;
}

export function getFacilityEquipmentDefinitions(
  config: SiteConfigData,
  facilityId: string
): FacilityEquipmentDefinition[] {
  return sortEquipments(
    config.equipments.filter((equipment) => equipment.facilityId === facilityId)
  ).map((equipment) => ({
    id: equipment.id,
    label: equipment.label,
    maxQuantity: equipment.maxQuantity,
    unit: equipment.unit,
    inputType: equipment.inputType,
    showInFacilityDetail: equipment.showInFacilityDetail,
  }));
}

export function getFacilityEquipmentDefinitionsByName(
  config: SiteConfigData,
  facilityName: string
) {
  const facility = getFacilityByName(config, facilityName);
  if (!facility) {
    return [];
  }

  return getFacilityEquipmentDefinitions(config, facility.id);
}

export function deriveFacilityEquipmentMode(equipments: EquipmentConfig[]) {
  if (equipments.some((equipment) => equipment.inputType === "radio")) {
    return "single" as const;
  }

  if (equipments.some((equipment) => equipment.inputType === "select")) {
    return "quantity" as const;
  }

  if (equipments.some((equipment) => equipment.inputType === "checkbox")) {
    return "checkbox" as const;
  }

  return "none" as const;
}

export function normalizeSiteConfig(input: Partial<SiteConfigData> | null | undefined) {
  const facilities = sortFacilities(
    (input?.facilities ?? [])
      .filter((facility): facility is FacilityConfig => Boolean(facility?.id))
      .map((facility, index) => ({
        id: String(facility.id),
        name: String(facility.name || "").trim(),
        category: FACILITY_CATEGORY_OPTIONS.includes(
          facility.category as FacilityCategory
        )
          ? (facility.category as FacilityCategory)
          : "회의공간",
        maxCapacity: Number(facility.maxCapacity || 0),
        imageDataUrl: String(facility.imageDataUrl || "").trim(),
        description: String(facility.description || "").trim(),
        equipmentMode: FACILITY_EQUIPMENT_MODE_OPTIONS.includes(
          facility.equipmentMode as FacilityEquipmentMode
        )
          ? (facility.equipmentMode as FacilityEquipmentMode)
          : "none",
        sortOrder: Number(facility.sortOrder ?? (index + 1) * 10),
      }))
      .filter((facility) => facility.name)
  );

  const facilityIdSet = new Set(facilities.map((facility) => facility.id));

  const equipments = sortEquipments(
    (input?.equipments ?? [])
      .filter((equipment): equipment is EquipmentConfig => Boolean(equipment?.id))
      .map((equipment, index) => ({
        id: String(equipment.id),
        facilityId: String(equipment.facilityId || "").trim(),
        label: String(equipment.label || "").trim(),
        maxQuantity: Math.max(1, Number(equipment.maxQuantity || 1)),
        unit: EQUIPMENT_UNIT_OPTIONS.includes(equipment.unit as EquipmentUnit)
          ? (equipment.unit as EquipmentUnit)
          : "개",
        inputType: EQUIPMENT_INPUT_TYPE_OPTIONS.includes(
          equipment.inputType as EquipmentInputType
        )
          ? (equipment.inputType as EquipmentInputType)
          : "checkbox",
        showInFacilityDetail:
          typeof equipment.showInFacilityDetail === "boolean"
            ? equipment.showInFacilityDetail
            : getDefaultEquipmentDetailVisibility(String(equipment.label || "")),
        sortOrder: Number(equipment.sortOrder ?? (index + 1) * 10),
      }))
      .filter(
        (equipment) => equipment.label && facilityIdSet.has(equipment.facilityId)
      )
  );

  return {
    facilities,
    equipments,
  } satisfies SiteConfigData;
}
