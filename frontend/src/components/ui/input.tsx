import * as React from "react"

import { cn } from "@/lib/utils"
import { controlBase } from "./control"

type InputProps = Omit<React.ComponentProps<"input">, "prefix"> & {
  /** Icon or text shown inside the field, before the value (search icon, "£"). */
  leading?: React.ReactNode
  /** Element after the value (clear button, unit, show/hide toggle). */
  trailing?: React.ReactNode
  /** Classes for the outer box; `inputClassName` styles the <input> itself. */
  inputClassName?: string
}

function Input({ className, inputClassName, leading, trailing, type, ...props }: InputProps) {
  return (
    <div
      data-slot="input"
      className={cn(
        controlBase,
        "flex h-11 items-center gap-2 px-3.5 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20",
        "has-[input[aria-invalid=true]]:border-danger has-[input[aria-invalid=true]]:ring-[3px] has-[input[aria-invalid=true]]:ring-danger/20",
        "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:bg-muted has-[input:disabled]:opacity-70 has-[input:disabled]:hover:border-input",
        className,
      )}
    >
      {leading && (
        <span className="flex shrink-0 items-center text-muted-foreground [&_svg]:size-4" aria-hidden={typeof leading !== "string" ? undefined : true}>
          {leading}
        </span>
      )}
      <input
        type={type}
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:appearance-none",
          inputClassName,
        )}
        {...props}
      />
      {trailing && <span className="flex shrink-0 items-center text-muted-foreground">{trailing}</span>}
    </div>
  )
}

export { Input }
export type { InputProps }
