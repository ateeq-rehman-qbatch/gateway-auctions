import { AlertCircle } from "lucide-react"
import * as React from "react"

import { cn } from "@/lib/utils"
import { Label } from "./label"

type FieldProps = {
  label: React.ReactNode
  htmlFor: string
  optional?: boolean
  hint?: React.ReactNode
  error?: string
  className?: string
  children: React.ReactNode
}

/** Label above the control, helper text (13px) and an error with icon below. */
function Field({ label, htmlFor, optional, hint, error, className, children }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} optional={optional}>
        {label}
      </Label>
      {children}
      {hint && !error && (
        <p id={`${htmlFor}-hint`} className="text-[13px] leading-5 text-muted-foreground">
          {hint}
        </p>
      )}
      <FieldError id={`${htmlFor}-error`} message={error} />
    </div>
  )
}

function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-[13px] leading-5 font-medium text-danger-strong">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      {message}
    </p>
  )
}

export { Field, FieldError }
