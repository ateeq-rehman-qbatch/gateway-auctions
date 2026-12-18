"use client"

import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center cursor-pointer justify-center gap-2 rounded-lg border border-transparent text-sm font-semibold whitespace-nowrap select-none outline-none transition-[background-color,box-shadow,transform,filter,border-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-busy:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "bg-gradient-brand text-primary-foreground shadow-sm hover:-translate-y-px hover:shadow-md hover:brightness-90",
        // Bid actions follow the brand theme (same look as primary); kept as a separate name for call sites.
        accent:
          "bg-gradient-brand text-primary-foreground shadow-sm hover:-translate-y-px hover:shadow-md hover:brightness-90",
        secondary:
          "border-border bg-card text-foreground shadow-sm hover:border-input hover:bg-muted",
        ghost: "text-foreground hover:bg-muted",
        destructive:
          "bg-danger text-danger-foreground shadow-sm hover:-translate-y-px hover:shadow-md hover:brightness-90",
        link: "h-auto rounded-sm p-0 text-primary-strong underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        sm: "h-9 px-3.5 max-sm:h-11",
        md: "h-11 px-5",
        lg: "h-[52px] px-7 text-base",
        "icon-sm": "size-9 max-sm:size-11",
        icon: "size-11",
      },
    },
    compoundVariants: [{ variant: "link", className: "px-0" }],
    defaultVariants: { variant: "primary", size: "md" },
  },
)

type Icon = React.ReactNode

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** Shows a spinner and disables the button. Width is preserved. */
    loading?: boolean
    leftIcon?: Icon
    rightIcon?: Icon
  }

function Button({
  className,
  variant,
  size,
  loading,
  leftIcon,
  rightIcon,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const spinner = <Loader2 className="animate-spin" aria-hidden />
  // With a left icon the spinner replaces it; otherwise it overlays the label so the width never changes.
  const overlay = loading && !leftIcon
  return (
    <ButtonPrimitive
      data-slot="button"
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {overlay && (
        <span className="absolute inset-0 grid place-items-center">{spinner}</span>
      )}
      {loading && leftIcon ? spinner : leftIcon}
      {overlay ? <span className="invisible contents">{children}</span> : children}
      {rightIcon}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
