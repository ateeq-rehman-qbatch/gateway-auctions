import * as React from "react"

import { cn } from "@/lib/utils"

type Props = Omit<React.ComponentProps<"input">, "type" | "role"> & { label?: React.ReactNode }

/** Native checkbox with role="switch". */
function Switch({ className, label, id, ...props }: Props) {
  const autoId = React.useId()
  const inputId = id ?? autoId
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
        <input
          id={inputId}
          type="checkbox"
          role="switch"
          className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full bg-input outline-none transition-colors duration-200 ease-out checked:bg-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
          {...props}
        />
        <span className="pointer-events-none relative ml-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out peer-checked:translate-x-5" />
      </span>
      {label && (
        <label htmlFor={inputId} className="cursor-pointer text-sm font-medium select-none">
          {label}
        </label>
      )}
    </div>
  )
}

export { Switch }
