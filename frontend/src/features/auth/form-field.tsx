"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import type { FieldError } from "react-hook-form";

import { Field } from "@/components/ui/field";
import { Input, type InputProps } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";

type Props = InputProps & {
  label: string;
  error?: FieldError | { message?: string };
  hint?: string;
  optional?: boolean;
  /** Render as a £ money input. */
  money?: boolean;
};

/** Label + control + helper + error, wired together for react-hook-form's `register`. */
export function FormField({ label, error, hint, optional, money, id, ...input }: Props) {
  const fieldId = id ?? input.name ?? label;
  const message = error?.message;
  const describedBy = [message ? `${fieldId}-error` : null, hint && !message ? `${fieldId}-hint` : null].filter(Boolean).join(" ") || undefined;
  const Control = money ? MoneyInput : Input;
  return (
    <Field label={label} htmlFor={fieldId} hint={hint} optional={optional} error={message}>
      <Control id={fieldId} aria-invalid={message ? true : undefined} aria-describedby={describedBy} {...input} />
    </Field>
  );
}

/** Password field with a show/hide toggle. */
export function PasswordField({ label, error, hint, id, ...input }: Omit<Props, "money" | "type" | "trailing" | "optional">) {
  const [visible, setVisible] = useState(false);
  const fieldId = id ?? input.name ?? label;
  const message = error?.message;
  const describedBy = [message ? `${fieldId}-error` : null, hint && !message ? `${fieldId}-hint` : null].filter(Boolean).join(" ") || undefined;
  return (
    <Field label={label} htmlFor={fieldId} hint={hint} error={message}>
      <Input
        id={fieldId}
        type={visible ? "text" : "password"}
        aria-invalid={message ? true : undefined}
        aria-describedby={describedBy}
        trailing={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide characters" : "Show characters"}
            aria-pressed={visible}
            className="-mr-2 grid size-9 place-items-center rounded-lg transition-colors duration-150 hover:bg-muted hover:text-foreground"
          >
            {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        }
        {...input}
      />
    </Field>
  );
}
