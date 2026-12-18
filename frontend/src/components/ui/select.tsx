"use client"

import * as React from "react"
import { Select as SelectPrimitive } from "@base-ui/react/select"
import { Check, ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"
import { controlBase, controlDisabled, controlFocus, optionRow, popupSurface } from "./control"

export type Option = { value: string; label: string }

type SelectProps = {
  id?: string
  value: string
  onValueChange: (value: string) => void
  options: readonly Option[]
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  "aria-label"?: string
  className?: string
}

/** Styled to match Input exactly. Keyboard: arrows, type-ahead, Enter, Esc. */
function Select({ id, value, onValueChange, options, placeholder = "Select…", disabled, invalid, className, ...rest }: SelectProps) {
  return (
    <SelectPrimitive.Root
      items={options as Option[]}
      value={value}
      onValueChange={(v) => onValueChange(v as string)}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-invalid={invalid || undefined}
        aria-label={rest["aria-label"]}
        className={cn(
          controlBase,
          controlFocus,
          controlDisabled,
          "group flex h-11 items-center justify-between gap-2 px-3.5 text-left outline-none data-popup-open:border-primary data-popup-open:ring-[3px] data-popup-open:ring-primary/20 aria-invalid:border-danger",
          className,
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} className="truncate data-placeholder:text-muted-foreground" />
        <SelectPrimitive.Icon className="text-muted-foreground transition-transform duration-150 group-data-popup-open:rotate-180">
          <ChevronDown className="size-4" aria-hidden />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-50 outline-none">
          <SelectPrimitive.Popup className={cn(popupSurface, "min-w-(--anchor-width)")}>
            <SelectPrimitive.List className="max-h-[min(20rem,var(--available-height))] overflow-y-auto">
              {options.map((o) => (
                <SelectPrimitive.Item key={o.value} value={o.value} className={cn(optionRow, "justify-between pr-2")}>
                  <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <Check className="size-4 text-primary-strong" aria-hidden />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

export { Select }
