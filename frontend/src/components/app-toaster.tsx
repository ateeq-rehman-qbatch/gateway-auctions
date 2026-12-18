"use client";

import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { Toaster } from "sonner";

import { useTheme } from "@/components/theme-provider";

/** Top-right toasts with icons and a coloured accent edge per type. */
export function AppToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      position="top-right"
      theme={theme}
      icons={{
        success: <CheckCircle2 className="size-5 text-success" aria-hidden />,
        error: <XCircle className="size-5 text-danger" aria-hidden />,
        warning: <AlertTriangle className="size-5 text-warning" aria-hidden />,
        info: <Info className="size-5 text-info" aria-hidden />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-[min(24rem,calc(100vw-2rem))] items-start gap-3 rounded-xl border border-border border-l-4 bg-popover p-4 text-popover-foreground shadow-lg",
          title: "text-sm font-semibold",
          description: "mt-0.5 text-[13px] text-muted-foreground",
          success: "border-l-success",
          error: "border-l-danger",
          warning: "border-l-warning",
          info: "border-l-info",
          icon: "mt-0.5 shrink-0",
          actionButton: "rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground",
          cancelButton: "rounded-lg bg-muted px-3 py-1.5 text-xs font-semibold",
        },
      }}
    />
  );
}
