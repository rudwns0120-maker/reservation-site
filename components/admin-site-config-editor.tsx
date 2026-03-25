"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  DEFAULT_SITE_CONFIG,
  deriveFacilityEquipmentMode,
  EQUIPMENT_UNIT_OPTIONS,
  FACILITY_CATEGORY_OPTIONS,
  type EquipmentConfig,
  type FacilityCategory,
  type FacilityConfig,
  type SiteConfigData,
} from "@/lib/site-config";

type SiteConfigEditorMode = "facilities" | "equipments";
type EquipmentKind = "equipment" | "other";

type AdminSiteConfigEditorProps = {
  mode: SiteConfigEditorMode;
  initialConfig?: SiteConfigData | null;
  onConfigSaved?: (config: SiteConfigData) => void;
};

function createFacilityId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `facility-${crypto.randomUUID()}`;
  }

  return `facility-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createEquipmentId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `equipment-${crypto.randomUUID()}`;
  }

  return `equipment-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getEmptyFacility(sortOrder: number): FacilityConfig {
  return {
    id: createFacilityId(),
    name: "",
    category: FACILITY_CATEGORY_OPTIONS[0],
    maxCapacity: 1,
    imageDataUrl: "",
    description: "",
    equipmentMode: "none",
    sortOrder,
  };
}

function getEmptyEquipment(
  facilityId: string,
  sortOrder: number,
  inputType: EquipmentConfig["inputType"] = "select"
): EquipmentConfig {
  return {
    id: createEquipmentId(),
    facilityId,
    label: "",
    maxQuantity: 1,
    unit: EQUIPMENT_UNIT_OPTIONS[0],
    inputType,
    showInFacilityDetail: true,
    sortOrder,
  };
}

function getEquipmentKind(inputType: EquipmentConfig["inputType"]): EquipmentKind {
  return inputType === "checkbox" ? "other" : "equipment";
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

function normalizeDraft(
  nextFacilities: FacilityConfig[],
  nextEquipments: EquipmentConfig[]
) {
  const facilities = nextFacilities
    .map((facility, index) => ({
      ...facility,
      name: facility.name.trim(),
      description: facility.description.trim(),
      maxCapacity: Math.max(0, Number(facility.maxCapacity || 0)),
      sortOrder: (index + 1) * 10,
    }))
    .filter((facility) => facility.name);

  const facilityIds = new Set(facilities.map((facility) => facility.id));

  const equipments = nextEquipments
    .filter((equipment) => facilityIds.has(equipment.facilityId))
    .map((equipment, index) => ({
      ...equipment,
      label: equipment.label.trim(),
      maxQuantity: Math.max(1, Number(equipment.maxQuantity || 1)),
      sortOrder: (index + 1) * 10,
    }))
    .filter((equipment) => equipment.label);

  const equipmentsByFacility = new Map<string, EquipmentConfig[]>();
  for (const equipment of equipments) {
    const current = equipmentsByFacility.get(equipment.facilityId) ?? [];
    current.push(equipment);
    equipmentsByFacility.set(equipment.facilityId, current);
  }

  return {
    facilities: facilities.map((facility) => ({
      ...facility,
      equipmentMode: deriveFacilityEquipmentMode(
        equipmentsByFacility.get(facility.id) ?? []
      ),
    })),
    equipments,
  } satisfies SiteConfigData;
}

export function AdminSiteConfigEditor({
  mode,
  initialConfig,
  onConfigSaved,
}: AdminSiteConfigEditorProps) {
  const [facilities, setFacilities] = useState<FacilityConfig[]>(
    initialConfig?.facilities ?? DEFAULT_SITE_CONFIG.facilities
  );
  const [equipments, setEquipments] = useState<EquipmentConfig[]>(
    initialConfig?.equipments ?? DEFAULT_SITE_CONFIG.equipments
  );
  const [selectedFacilityId, setSelectedFacilityId] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (initialConfig) {
      setFacilities(initialConfig.facilities);
      setEquipments(initialConfig.equipments);
    }
  }, [initialConfig]);

  const sortedFacilities = useMemo(
    () => [...facilities].sort((a, b) => a.sortOrder - b.sortOrder),
    [facilities]
  );

  const sortedEquipments = useMemo(
    () => [...equipments].sort((a, b) => a.sortOrder - b.sortOrder),
    [equipments]
  );

  useEffect(() => {
    if (!selectedFacilityId && sortedFacilities[0]?.id) {
      setSelectedFacilityId(sortedFacilities[0].id);
    }

    if (
      selectedFacilityId &&
      !sortedFacilities.some((facility) => facility.id === selectedFacilityId)
    ) {
      setSelectedFacilityId(sortedFacilities[0]?.id ?? "");
    }
  }, [selectedFacilityId, sortedFacilities]);

  const selectedFacilityEquipments = useMemo(
    () =>
      sortedEquipments.filter(
        (equipment) => equipment.facilityId === selectedFacilityId
      ),
    [selectedFacilityId, sortedEquipments]
  );
  const selectedFacility = useMemo(
    () =>
      sortedFacilities.find((facility) => facility.id === selectedFacilityId) ??
      null,
    [selectedFacilityId, sortedFacilities]
  );

  function moveSelectedFacilityEquipment(
    equipmentId: string,
    direction: "up" | "down"
  ) {
    if (!selectedFacilityId) {
      return;
    }

    const currentIndex = selectedFacilityEquipments.findIndex(
      (equipment) => equipment.id === equipmentId
    );

    if (currentIndex < 0) {
      return;
    }

    const nextIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

    if (nextIndex < 0 || nextIndex >= selectedFacilityEquipments.length) {
      return;
    }

    const reordered = [...selectedFacilityEquipments];
    [reordered[currentIndex], reordered[nextIndex]] = [
      reordered[nextIndex],
      reordered[currentIndex],
    ];

    const nextSortOrder = new Map(
      reordered.map((equipment, index) => [equipment.id, (index + 1) * 10])
    );

    setEquipments((prev) =>
      prev.map((equipment) =>
        equipment.facilityId === selectedFacilityId &&
        nextSortOrder.has(equipment.id)
          ? {
              ...equipment,
              sortOrder: nextSortOrder.get(equipment.id) ?? equipment.sortOrder,
            }
          : equipment
      )
    );
  }

  async function handleSave() {
    const payload = normalizeDraft(facilities, equipments);

    try {
      setIsSaving(true);

      const response = await fetch("/api/site-config", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await readJsonSafely(response);

      if (!response.ok || !result?.success) {
        alert(result?.message || "시설 설정 저장에 실패했습니다.");
        return;
      }

      setFacilities(result.facilities ?? payload.facilities);
      setEquipments(result.equipments ?? payload.equipments);
      onConfigSaved?.({
        facilities: result.facilities ?? payload.facilities,
        equipments: result.equipments ?? payload.equipments,
      });
      alert(result.message || "시설 설정이 저장되었습니다.");
    } catch (error) {
      console.error(error);
      alert("시설 설정 저장 중 오류가 발생했습니다.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleFacilityImageChange(
    facilityId: string,
    file: File | null
  ) {
    if (!file) {
      setFacilities((prev) =>
        prev.map((facility) =>
          facility.id === facilityId
            ? { ...facility, imageDataUrl: "" }
            : facility
        )
      );
      return;
    }

    const imageDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

    setFacilities((prev) =>
      prev.map((facility) =>
        facility.id === facilityId
          ? { ...facility, imageDataUrl }
          : facility
      )
    );
  }

  if (mode === "facilities") {
    return (
      <div className="rounded-xl bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
        <div className="mb-4 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-lg font-bold text-black">시설관리</h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              onClick={() =>
                setFacilities((prev) => [
                  ...prev,
                  getEmptyFacility((prev.length + 1) * 10),
                ])
              }
              className="cursor-pointer rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-black"
            >
              시설 추가
            </button>
            <button
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="cursor-pointer rounded-md bg-[#0d6efd] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? "저장 중..." : "시설 저장"}
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {sortedFacilities.map((facility) => (
            <div
              key={facility.id}
              className="grid gap-4 overflow-hidden rounded-xl border border-gray-200 p-4 lg:grid-cols-[180px_1fr]"
            >
              <div className="space-y-2">
                <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50 text-xs text-gray-500">
                  {facility.imageDataUrl ? (
                    <Image
                      src={facility.imageDataUrl}
                      alt={facility.name || "시설 이미지"}
                      width={480}
                      height={360}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>등록된 사진이 없습니다.</span>
                  )}
                </div>
                <div className="flex w-full gap-2">
                  <input
                    id={`facility-image-${facility.id}`}
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      void handleFacilityImageChange(
                        facility.id,
                        e.target.files?.[0] ?? null
                      )
                    }
                    className="hidden"
                  />
                  <label
                    htmlFor={`facility-image-${facility.id}`}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-black"
                  >
                    {facility.imageDataUrl ? "사진 변경" : "사진 등록"}
                  </label>
                  {facility.imageDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleFacilityImageChange(facility.id, null)
                      }
                      className="flex-1 whitespace-nowrap rounded-md border border-red-300 bg-white px-3 py-2 text-sm font-bold text-red-500"
                    >
                      사진 삭제
                    </button>
                  )}
                </div>
              </div>

              <div className="grid min-w-0 gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    시설명
                  </label>
                  <input
                    type="text"
                    value={facility.name}
                    onChange={(e) =>
                      setFacilities((prev) =>
                        prev.map((item) =>
                          item.id === facility.id
                            ? { ...item, name: e.target.value }
                            : item
                        )
                      )
                    }
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    시설 구분
                  </label>
                  <select
                    value={facility.category}
                    onChange={(e) =>
                      setFacilities((prev) =>
                        prev.map((item) =>
                          item.id === facility.id
                            ? {
                                ...item,
                                category: e.target.value as FacilityCategory,
                              }
                            : item
                        )
                      )
                    }
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  >
                    {FACILITY_CATEGORY_OPTIONS.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-black">
                    최대 인원수
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={facility.maxCapacity}
                    onChange={(e) =>
                      setFacilities((prev) =>
                        prev.map((item) =>
                          item.id === facility.id
                            ? {
                                ...item,
                                maxCapacity: Number(
                                  e.target.value.replace(/[^0-9]/g, "") || 0
                                ),
                              }
                            : item
                        )
                      )
                    }
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  />
                  <p className="mt-1 text-[10px] tracking-tight text-gray-500 sm:whitespace-nowrap">
                    예약 차단에는 사용하지 않고, 정보 확인용으로만 표시됩니다.
                  </p>
                </div>

                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-bold text-black">
                    시설 설명
                  </label>
                  <textarea
                    value={facility.description}
                    onChange={(e) =>
                      setFacilities((prev) =>
                        prev.map((item) =>
                          item.id === facility.id
                            ? { ...item, description: e.target.value }
                            : item
                        )
                      )
                    }
                    rows={4}
                    placeholder="시설 상세정보에 표시할 설명을 입력해 주세요"
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black placeholder:text-[10px] placeholder:tracking-tight placeholder:text-gray-500 outline-none"
                  />
                  <p className="mt-1 text-[10px] tracking-tight text-gray-500 sm:whitespace-nowrap">
                    이용자 페이지 시설 상세정보의 설명 영역에 표시됩니다.
                  </p>
                </div>

                <div className="md:col-span-2 md:flex md:items-end md:justify-end">
                  <button
                    onClick={() => {
                      if (!window.confirm("시설을 삭제하시겠습니까?")) {
                        return;
                      }

                      setFacilities((prev) =>
                        prev.filter((item) => item.id !== facility.id)
                      );
                      setEquipments((prev) =>
                        prev.filter((item) => item.facilityId !== facility.id)
                      );
                    }}
                    className="w-full cursor-pointer rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-500 md:w-auto"
                  >
                    시설 삭제
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white p-6 shadow-[0_4px_12px_rgba(0,0,0,0.05)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-black">장비관리</h2>
        <div className="flex gap-2">
          <button
            onClick={() =>
              selectedFacilityId &&
              setEquipments((prev) => [
                ...prev,
                getEmptyEquipment(
                  selectedFacilityId,
                  (selectedFacilityEquipments.length + 1) * 10,
                  selectedFacility?.equipmentMode === "single"
                    ? "radio"
                    : "select"
                ),
              ])
            }
            disabled={!selectedFacilityId}
            className="cursor-pointer rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-60"
          >
            장비 추가
          </button>
          <button
            onClick={() => void handleSave()}
            disabled={isSaving}
            className="cursor-pointer rounded-md bg-[#0d6efd] px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? "저장 중..." : "장비 저장"}
          </button>
        </div>
      </div>

      <div className="mb-4 max-w-sm">
        <label className="mb-2 block text-sm font-bold text-black">
          시설 선택
        </label>
        <select
          value={selectedFacilityId}
          onChange={(e) => setSelectedFacilityId(e.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
        >
          {sortedFacilities.map((facility) => (
            <option key={facility.id} value={facility.id}>
              {facility.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        {selectedFacilityEquipments.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-sm text-black">
            등록된 장비가 없습니다. 필요하면 장비를 추가해 주세요.
          </div>
        ) : (
          selectedFacilityEquipments.map((equipment, index) => (
            <div
              key={equipment.id}
              className="grid gap-3 rounded-xl border border-gray-200 p-4 md:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]"
            >
              <div>
                <label className="mb-2 block text-sm font-bold text-black">
                  장비명
                </label>
                <input
                  type="text"
                  value={equipment.label}
                  onChange={(e) =>
                    setEquipments((prev) =>
                      prev.map((item) =>
                        item.id === equipment.id
                          ? { ...item, label: e.target.value }
                          : item
                      )
                    )
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-black">
                  종류
                </label>
                {selectedFacility?.equipmentMode === "single" ? (
                  <input
                    type="text"
                    value="운영체제"
                    disabled
                    className="w-full rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-black outline-none"
                  />
                ) : (
                  <select
                    value={getEquipmentKind(equipment.inputType)}
                    onChange={(e) =>
                      setEquipments((prev) =>
                        prev.map((item) =>
                          item.id === equipment.id
                            ? {
                                ...item,
                                inputType:
                                  e.target.value === "other"
                                    ? "checkbox"
                                    : item.inputType === "radio"
                                      ? "radio"
                                      : "select",
                                maxQuantity:
                                  e.target.value === "other"
                                    ? 1
                                    : Math.max(1, item.maxQuantity),
                              }
                            : item
                        )
                      )
                    }
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none"
                  >
                    <option value="equipment">장비</option>
                    <option value="other">기타</option>
                  </select>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-black">
                  최대 수량
                </label>
                <input
                  type="number"
                  min={1}
                  value={equipment.maxQuantity}
                  disabled={
                    selectedFacility?.equipmentMode === "single" ||
                    getEquipmentKind(equipment.inputType) === "other"
                  }
                  onChange={(e) =>
                    setEquipments((prev) =>
                      prev.map((item) =>
                        item.id === equipment.id
                          ? {
                              ...item,
                              maxQuantity: Number(
                                e.target.value.replace(/[^0-9]/g, "") || 1
                              ),
                            }
                          : item
                      )
                    )
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none disabled:cursor-not-allowed disabled:bg-gray-50"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-black">
                  단위
                </label>
                <select
                  value={equipment.unit}
                  disabled={
                    selectedFacility?.equipmentMode === "single" ||
                    getEquipmentKind(equipment.inputType) === "other"
                  }
                  onChange={(e) =>
                    setEquipments((prev) =>
                      prev.map((item) =>
                        item.id === equipment.id
                          ? {
                              ...item,
                              unit: e.target.value as EquipmentConfig["unit"],
                            }
                          : item
                      )
                    )
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-black outline-none disabled:cursor-not-allowed disabled:bg-gray-50"
                >
                  {EQUIPMENT_UNIT_OPTIONS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-black">
                  상세정보 표출
                </label>
                <label className="flex h-[42px] items-center gap-2 rounded-md border border-gray-300 px-3 py-2 text-sm text-black">
                  <input
                    type="checkbox"
                    checked={equipment.showInFacilityDetail}
                    onChange={(e) =>
                      setEquipments((prev) =>
                        prev.map((item) =>
                          item.id === equipment.id
                            ? {
                                ...item,
                                showInFacilityDetail: e.target.checked,
                              }
                            : item
                        )
                      )
                    }
                  />
                  표시
                </label>
              </div>
              <div className="flex items-end">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      moveSelectedFacilityEquipment(equipment.id, "up")
                    }
                    disabled={index === 0}
                    className="cursor-pointer rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      moveSelectedFacilityEquipment(equipment.id, "down")
                    }
                    disabled={index === selectedFacilityEquipments.length - 1}
                    className="cursor-pointer rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ▼
                  </button>
                  <button
                    onClick={() =>
                      setEquipments((prev) =>
                        prev.filter((item) => item.id !== equipment.id)
                      )
                    }
                    className="cursor-pointer rounded-md border border-red-300 bg-white px-3 py-2 text-sm font-bold text-red-500"
                  >
                    삭제
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
