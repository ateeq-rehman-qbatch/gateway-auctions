import { cva, type VariantProps } from "class-variance-authority"
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react"
import * as React from "react"

import { cn } from "@/lib/utils"

const alertVariants = cva("flex gap-3 rounded-xl border p-4 text-sm", {
  variants: {
    variant: {
      info: "border-info/30 bg-info-soft text-info-strong",
      success: "border-success/30 bg-success-soft text-success-strong",
      warning: "border-warning/30 bg-warning-soft text-warning-strong",
      error: "border-danger/30 bg-danger-soft text-danger-strong",
    },
  },
  defaultVariants: { variant: "info" },
})

const icons = { info: Info, success: CheckCircle2, warning: AlertTriangle, error: XCircle }

function Alert({
  className,
  variant = "info",
  title,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & VariantProps<typeof alertVariants> & { title?: React.ReactNode }) {
  const Icon = icons[variant ?? "info"]
  return (
    <div role={variant === "error" ? "alert" : "status"} className={cn(alertVariants({ variant }), className)} {...props}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="leading-6">{children}</div>}
      </div>
    </div>
  )
}

export { Alert }
