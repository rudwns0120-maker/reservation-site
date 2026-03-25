"use client";

import Image from "next/image";

type FacilityDetailModalProps = {
  isOpen: boolean;
  title: string;
  categoryLabel: string;
  maxCapacity: number;
  imageDataUrl?: string;
  description?: string;
  equipmentLabels: string[];
  showEquipmentSection?: boolean;
  onClose: () => void;
};

export function FacilityDetailModal({
  isOpen,
  title,
  categoryLabel,
  maxCapacity,
  imageDataUrl = "",
  description = "",
  equipmentLabels,
  showEquipmentSection = true,
  onClose,
}: FacilityDetailModalProps) {
  if (!isOpen) {
    return null;
  }

  const hasImage = Boolean(imageDataUrl.trim());
  const isDataUrlImage = imageDataUrl.startsWith("data:");
  const shouldShowEquipmentCard =
    showEquipmentSection && equipmentLabels.length > 0;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/35 px-4">
      <div className="w-full max-w-[1120px] rounded-2xl bg-white p-5 shadow-[0_10px_25px_rgba(0,0,0,0.18)]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-bold text-black">시설 상세정보</h3>
          <button
            onClick={onClose}
            className="cursor-pointer text-2xl font-bold text-gray-700"
            aria-label="시설 상세정보 닫기"
          >
            ×
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-[480px_minmax(0,1fr)] md:items-stretch">
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
            {hasImage ? (
              isDataUrlImage ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageDataUrl}
                    alt={title}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </>
              ) : (
                <Image
                  src={imageDataUrl}
                  alt={title}
                  width={720}
                  height={540}
                  unoptimized
                  className="aspect-[4/3] w-full object-cover"
                />
              )
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center text-sm text-gray-500">
                등록된 사진이 없습니다.
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-3 md:h-full">
            <div className="rounded-xl border border-gray-200 bg-white p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8e7cc3]">
                시설
              </p>
              <h4 className="mt-1 text-lg font-bold text-black">{title}</h4>
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg bg-gray-50 px-3 py-2.5">
                  <p className="text-[11px] text-gray-500">시설 구분</p>
                  <p className="mt-1 text-sm font-bold text-black">
                    {categoryLabel}
                  </p>
                </div>
                <div className="rounded-lg bg-gray-50 px-3 py-2.5">
                  <p className="text-[11px] text-gray-500">최대 인원수</p>
                  <p className="mt-1 text-sm font-bold text-black">
                    {maxCapacity}명
                  </p>
                </div>
              </div>
            </div>

            <div
              className={`flex flex-col rounded-xl border border-gray-200 bg-white p-3.5 ${
                shouldShowEquipmentCard ? "" : "md:flex-1"
              }`}
            >
              <p className="text-[13px] font-bold text-black">시설 설명</p>
              <div
                className={`mt-2 overflow-y-auto pr-1 ${
                  shouldShowEquipmentCard
                    ? "max-h-[68px]"
                    : "max-h-[200px] md:h-full md:max-h-none"
                }`}
              >
                {description ? (
                  <p className="whitespace-pre-wrap text-[13px] leading-5 text-gray-700">
                    {description}
                  </p>
                ) : (
                  <p className="text-[13px] text-gray-500">
                    등록된 시설 설명이 없습니다.
                  </p>
                )}
              </div>
            </div>

            {shouldShowEquipmentCard && (
              <div className="rounded-xl border border-gray-200 bg-white p-3.5">
                <p className="text-[13px] font-bold text-black">
                  이용 가능 장비
                </p>
                <div className="mt-2 max-h-[56px] overflow-y-auto pr-1">
                  <ul className="flex flex-wrap gap-1.5">
                    {equipmentLabels.map((label) => (
                      <li
                        key={label}
                        className="rounded-full border border-[#ddd4f0] bg-[#f7f5fc] px-2.5 py-1 text-[12px] text-[#5a4a86]"
                      >
                        {label}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
