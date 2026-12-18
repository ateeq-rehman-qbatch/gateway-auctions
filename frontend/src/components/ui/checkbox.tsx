import { Check, Minus } from "lucide-react"
import * as React from "react"

import { cn } from "@/lib/utils"

type Props = Omit<React.ComponentProps<"input">, "type" | "size"> & {
  label?: React.ReactNode
  description?: React.ReactNode
  indeterminate?: boolean
}

/** Native checkbox (works with react-hook-form `register`) drawn at 20px with an animated check. */
function Checkbox({ className, label, description, indeterminate, id, ...props }: Props) {
  const autoId = React.useId()
  const inputId = id ?? autoId
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <span className="relative mt-0.5 grid size-5 shrink-0 place-items-center">
        <input
          id={inputId}
          type="checkbox"
          className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-md border border-input bg-card outline-none transition-colors duration-150 hover:border-input-hover checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
          {...props}
          ref={(el) => {
            if (el) el.indeterminate = !!indeterminate
            const r = (props as { ref?: React.Ref<HTMLInputElement> }).ref
            if (typeof r === "function") r(el)
            else if (r) (r as React.RefObject<HTMLInputElement | null>).current = el
          }}
        />
        <Check
          className="pointer-events-none relative size-3.5 scale-50 text-primary-foreground opacity-0 transition-[transform,opacity] duration-150 ease-out peer-checked:scale-100 peer-checked:opacity-100"
          strokeWidth={3}
          aria-hidden
        />
        {indeterminate && <Minus className="pointer-events-none absolute size-3.5 text-primary-foreground" strokeWidth={3} aria-hidden />}
      </span>
      {(label || description) && (
        <label htmlFor={inputId} className="cursor-pointer text-sm leading-5 select-none">
          <span className="font-medium">{label}</span>
          {description && <span className="block text-[13px] text-muted-foreground">{description}</span>}
        </label>
      )}
    </div>
  )
}

export { Checkbox }
