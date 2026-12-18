"use client"

import * as React from "react"

import { fromCents, isMoney, toCents } from "@/features/auctions/money"
import { cn } from "@/lib/utils"
import { Input, type InputProps } from "./input"

/** Sets an input's value and notifies React/react-hook-form as if the user typed it. */
function setNativeValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
  setter?.call(el, value)
  el.dispatchEvent(new Event("input", { bubbles: true }))
}

/** £ prefix, tabular numerals, numeric keyboard on mobile, formats to 2 decimals on blur. */
function MoneyInput({ className, inputClassName, onBlur, ...props }: Omit<InputProps, "leading" | "type">) {
  return (
    <Input
      leading={<span aria-hidden className="text-base font-medium text-foreground md:text-sm">£</span>}
      inputMode="decimal"
      autoComplete="off"
      className={className}
      inputClassName={cn("num", inputClassName)}
      onBlur={(e) => {
        const el = e.currentTarget
        const v = el.value.trim()
        if (v !== "" && isMoney(v)) {
          const next = fromCents(toCents(v))
          if (next !== el.value) setNativeValue(el, next)
        }
        onBlur?.(e)
      }}
      {...props}
    />
  )
}

export { MoneyInput }
