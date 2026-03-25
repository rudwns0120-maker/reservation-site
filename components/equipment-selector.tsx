"use client";

import {
  EXTERNAL_EQUIP,
  getEquipmentCount,
  NONE_EQUIP,
  setEquipmentQuantity,
} from "@/lib/booking-equipment";
import type { FacilityEquipmentDefinition } from "@/lib/site-config";

type EquipmentSelectorProps = {
  definitions: FacilityEquipmentDefinition[];
  selected: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  inputName: string;
};

export function EquipmentSelector({
  definitions,
  selected,
  onChange,
  disabled = false,
  inputName,
}: EquipmentSelectorProps) {
  const hasNoneSelected = selected.includes(NONE_EQUIP);

  return (
    <div className="space-y-2">
      {definitions.map((definition) => {
        const checked = selected.includes(definition.label);
        const count = getEquipmentCount(selected, definition.label);
        const isNoneOption = definition.label === NONE_EQUIP;
        const isExternalOption = definition.label === EXTERNAL_EQUIP;
        const disableRow =
          disabled || (hasNoneSelected && !isNoneOption && !isExternalOption);

        if (definition.inputType === "select") {
          return (
            <div
              key={definition.id}
              className="flex items-center justify-between gap-3 border-b border-gray-100 px-3 py-2 text-sm text-black last:border-b-0 md:min-h-[56px]"
            >
              <span>{definition.label}</span>
              <select
                value={count}
                disabled={disableRow}
                onChange={(e) =>
                  onChange(
                    setEquipmentQuantity(
                      selected,
                      definition.label,
                      Number(e.target.value)
                    )
                  )
                }
                className="h-9 w-[96px] min-w-[96px] rounded-md border border-gray-300 px-2 py-1 text-sm text-black outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                {Array.from(
                  { length: definition.maxQuantity + 1 },
                  (_, index) => index
                ).map((value) => (
                  <option key={value} value={value}>
                    {value}
                    {definition.unit}
                  </option>
                ))}
              </select>
            </div>
          );
        }

        return (
          <label
            key={definition.id}
            className={`flex cursor-pointer items-start gap-2 border-b border-gray-100 px-3 py-2 text-sm text-black last:border-b-0 md:min-h-[56px] md:items-center ${
              disableRow ? "cursor-not-allowed opacity-60" : ""
            }`}
          >
            <input
              type={definition.inputType === "radio" ? "radio" : "checkbox"}
              name={
                definition.inputType === "radio"
                  ? inputName
                  : `${inputName}-${definition.id}`
              }
              checked={checked}
              disabled={disableRow}
              onChange={() => {
                if (definition.inputType === "radio") {
                  onChange([definition.label]);
                  return;
                }

                if (checked) {
                  onChange(
                    selected.filter((value) => value !== definition.label)
                  );
                  return;
                }

                onChange([...selected, definition.label]);
              }}
              className="mt-0.5"
            />
            <span>{definition.label}</span>
          </label>
        );
      })}
    </div>
  );
}
