import { Check } from "lucide-react"
import * as React from "react"

import { cn } from "@/lib/utils"

type RadioProps = Omit<React.ComponentProps<"input">, "type"> & { label?: React.ReactNode }

/** Native radio drawn at 20px with a scale-in dot. */
function Radio({ className, label, id, ...props }: RadioProps) {
  const autoId = React.useId()
  const inputId = id ?? autoId
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="relative grid size-5 shrink-0 place-items-center">
        <input
          id={inputId}
          type="radio"
          className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full border border-input bg-card outline-none transition-colors duration-150 hover:border-input-hover checked:border-primary checked:bg-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
          {...props}
        />
        <span className="pointer-events-none relative size-2 scale-0 rounded-full bg-primary-foreground transition-transform duration-150 ease-out peer-checked:scale-100" />
      </span>
      {label && (
        <label htmlFor={inputId} className="cursor-pointer text-sm font-medium select-none">
          {label}
        </label>
      )}
    </div>
  )
}

type RadioCardProps = Omit<React.ComponentProps<"input">, "type"> & {
  title: string
  description?: string
  icon?: React.ReactNode
}

/**
 * Large clickable card for choices (seller/buyer, Start now / Schedule).
 * The real <input type="radio"> covers the card, so it is keyboard-, label- and test-friendly.
 */
function RadioCard({ className, title, description, icon, ...props }: RadioCardProps) {
  return (
    <label
      className={cn(
        "relative flex min-h-14 items-start gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm transition-[border-color,box-shadow,background-color] duration-150 ease-out hover:border-input has-checked:border-primary has-checked:bg-primary-soft/40 has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-2 has-focus-visible:ring-primary has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background has-disabled:opacity-60",
        className,
      )}
    >
      <input type="radio" className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed" aria-label={description ? `${title}. ${description}` : title} {...props} />
      {icon && (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground transition-colors duration-150 peer-checked:bg-primary peer-checked:text-primary-foreground [&_svg]:size-5">
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-6 font-semibold">{title}</span>
        {description && <span className="block text-[13px] leading-5 text-muted-foreground">{description}</span>}
      </span>
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-input text-primary-foreground transition-colors duration-150 peer-checked:border-primary peer-checked:bg-primary [&_svg]:scale-0 peer-checked:[&_svg]:scale-100">
        <Check className="size-3 transition-transform duration-150" strokeWidth={3} aria-hidden />
      </span>
    </label>
  )
}

export { Radio, RadioCard }
