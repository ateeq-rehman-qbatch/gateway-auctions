"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

function Label({
  className,
  optional,
  children,
  ...props
}: React.ComponentProps<"label"> & { optional?: boolean }) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-1.5 text-sm leading-5 font-medium text-foreground select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
      {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
    </label>
  )
}

export { Label }
