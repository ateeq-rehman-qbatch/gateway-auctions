import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Sticky header, 56px rows, subtle row hover. Under 640px every row becomes a stacked card:
 * give each <TD> a `label` and it is shown next to its value.
 */
function Table({ className, wrapperClassName, ...props }: React.ComponentProps<"table"> & { wrapperClassName?: string }) {
  return (
    <div
      className={cn(
        "relative max-h-[70vh] w-full overflow-auto rounded-2xl border border-border bg-card shadow-sm max-sm:max-h-none max-sm:overflow-visible max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none",
        wrapperClassName,
      )}
    >
      <table data-slot="table" className={cn("w-full caption-bottom text-sm", className)} {...props} />
    </div>
  )
}

function THead({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead className={cn("sticky top-0 z-10 bg-muted text-left max-sm:sr-only", className)} {...props} />
}

function TBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody className={cn("divide-y divide-border max-sm:block max-sm:space-y-3 max-sm:divide-y-0", className)} {...props} />
}

function TR({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      className={cn(
        "h-14 transition-colors duration-150 hover:bg-muted/60",
        "max-sm:block max-sm:h-auto max-sm:space-y-2 max-sm:rounded-2xl max-sm:border max-sm:border-border max-sm:bg-card max-sm:p-4 max-sm:shadow-sm max-sm:hover:bg-card",
        className,
      )}
      {...props}
    />
  )
}

function TH({ className, align, ...props }: React.ComponentProps<"th"> & { align?: "right" }) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase",
        align === "right" ? "text-right" : "text-left",
        className,
      )}
      {...props}
    />
  )
}

function TD({
  className,
  label,
  numeric,
  ...props
}: React.ComponentProps<"td"> & { label?: string; numeric?: boolean }) {
  return (
    <td
      data-label={label}
      className={cn(
        "px-4 py-2 align-middle",
        numeric && "num text-right",
        "max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-4 max-sm:px-0 max-sm:py-0 max-sm:text-right max-sm:before:text-xs max-sm:before:font-medium max-sm:before:text-muted-foreground max-sm:before:content-[attr(data-label)]",
        className,
      )}
      {...props}
    />
  )
}

export { Table, THead, TBody, TR, TH, TD }
