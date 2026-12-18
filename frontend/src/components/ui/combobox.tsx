"use client"

import * as React from "react"
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import { Check, ChevronDown, Search, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { controlBase, optionRow, popupSurface } from "./control"
import type { Option } from "./select"

type ComboboxProps = {
  id?: string
  value: string
  onValueChange: (value: string) => void
  options: readonly Option[]
  placeholder?: string
  emptyText?: string
  disabled?: boolean
  "aria-label"?: string
  className?: string
}

/** Searchable select: type to filter, arrows to move, Enter to choose, clear button resets. */
function Combobox({ id, value, onValueChange, options, placeholder = "Search…", emptyText = "No matches", disabled, className, ...rest }: ComboboxProps) {
  const selected = options.find((o) => o.value === value) ?? null
  return (
    <ComboboxPrimitive.Root
      items={options as Option[]}
      value={selected}
      onValueChange={(o: Option | null) => onValueChange(o?.value ?? "")}
      itemToStringLabel={(o: Option) => o.label}
      isItemEqualToValue={(a: Option, b: Option) => a.value === b.value}
      disabled={disabled}
    >
      <ComboboxPrimitive.InputGroup
        className={cn(
          controlBase,
          "relative flex h-11 items-center gap-2 px-3.5 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20",
          className,
        )}
      >
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <ComboboxPrimitive.Input
          id={id}
          aria-label={rest["aria-label"]}
          placeholder={placeholder}
          className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
        />
        {value && (
          <ComboboxPrimitive.Clear
            aria-label="Clear selection"
            className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </ComboboxPrimitive.Clear>
        )}
        <ComboboxPrimitive.Trigger aria-label="Open options" className="grid size-6 shrink-0 place-items-center text-muted-foreground">
          <ChevronDown className="size-4" aria-hidden />
        </ComboboxPrimitive.Trigger>
      </ComboboxPrimitive.InputGroup>
      <ComboboxPrimitive.Portal>
        <ComboboxPrimitive.Positioner sideOffset={6} className="z-50 outline-none">
          <ComboboxPrimitive.Popup className={cn(popupSurface, "w-(--anchor-width) max-w-(--available-width)")}>
            <ComboboxPrimitive.Empty className="px-3 py-3 text-sm text-muted-foreground empty:hidden">{emptyText}</ComboboxPrimitive.Empty>
            <ComboboxPrimitive.List className="max-h-[min(20rem,var(--available-height))] overflow-y-auto">
              {(o: Option) => (
                <ComboboxPrimitive.Item key={o.value} value={o} className={cn(optionRow, "justify-between pr-2")}>
                  <span>{o.label}</span>
                  <ComboboxPrimitive.ItemIndicator>
                    <Check className="size-4 text-primary-strong" aria-hidden />
                  </ComboboxPrimitive.ItemIndicator>
                </ComboboxPrimitive.Item>
              )}
            </ComboboxPrimitive.List>
          </ComboboxPrimitive.Popup>
        </ComboboxPrimitive.Positioner>
      </ComboboxPrimitive.Portal>
    </ComboboxPrimitive.Root>
  )
}

export { Combobox }
