/** Shared look for every text-like control (Input, Textarea, Select trigger, DateTimePicker trigger). */
export const controlBase =
  "w-full rounded-lg border border-input bg-card text-base text-foreground transition-[border-color,box-shadow,background-color] duration-150 ease-out md:text-sm hover:border-input-hover";

export const controlFocus =
  "focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/20 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20";

export const controlInvalid =
  "aria-invalid:border-danger aria-invalid:ring-[3px] aria-invalid:ring-danger/20 aria-invalid:hover:border-danger";

export const controlDisabled = "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70 disabled:hover:border-input";

/** Popover/listbox surface used by Select, Combobox, DropdownMenu, DateTimePicker. */
export const popupSurface =
  "z-50 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none origin-(--transform-origin) transition-[opacity,transform] duration-150 ease-out data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0";

/** 36px option row with highlight. */
export const optionRow =
  "relative flex h-9 cursor-default select-none items-center gap-2 rounded-lg px-2.5 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:opacity-50";
