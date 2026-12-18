"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"

/** Accessible modal (focus trap, Esc to close, focus restore). `Dialog` and `Sheet` are the same primitive. */
const Sheet = DialogPrimitive.Root
const SheetTrigger = DialogPrimitive.Trigger
const SheetClose = DialogPrimitive.Close
const Dialog = Sheet
const DialogTrigger = SheetTrigger
const DialogClose = SheetClose

type Side = "bottom" | "center" | "left" | "right"

const sideClass: Record<Side, string> = {
  bottom:
    "inset-x-0 bottom-0 rounded-t-3xl border-t data-ending-style:translate-y-full data-starting-style:translate-y-full",
  center:
    "left-1/2 top-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border data-ending-style:scale-95 data-starting-style:scale-95 data-ending-style:opacity-0 data-starting-style:opacity-0",
  left: "inset-y-0 left-0 h-dvh w-[min(22rem,88vw)] max-h-none border-r data-ending-style:-translate-x-full data-starting-style:-translate-x-full",
  right: "inset-y-0 right-0 h-dvh w-[min(22rem,88vw)] max-h-none border-l data-ending-style:translate-x-full data-starting-style:translate-x-full",
}

function SheetContent({
  className,
  children,
  title,
  description,
  side = "bottom",
  ...props
}: DialogPrimitive.Popup.Props & { title: string; description?: string; side?: Side }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-[2px] transition-opacity duration-250 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0" />
      <DialogPrimitive.Popup
        className={cn(
          "fixed z-50 flex max-h-[90dvh] flex-col overflow-y-auto border-border bg-card p-6 text-card-foreground shadow-lg outline-none transition-[transform,opacity] duration-250 ease-out",
          sideClass[side],
          className,
        )}
        {...props}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <DialogPrimitive.Title className="font-heading text-lg font-semibold">{title}</DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">{description}</DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close
            aria-label="Close"
            className="-mr-2 -mt-1 grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" aria-hidden />
          </DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  )
}

export { Sheet, SheetTrigger, SheetClose, SheetContent, Dialog, DialogTrigger, DialogClose, SheetContent as DialogContent }
