"use client"

import { format, parse } from "date-fns"
import { CalendarDays, Clock } from "lucide-react"
import * as React from "react"

import { timeZoneLabel } from "@/features/auctions/format"
import { cn } from "@/lib/utils"
import { Button } from "./button"
import { Calendar } from "./calendar"
import { controlBase, controlDisabled, controlFocus } from "./control"
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "./popover"

const FORMAT = "yyyy-MM-dd'T'HH:mm"

type Props = {
  id?: string
  /** Local date-time as "YYYY-MM-DDTHH:mm" (the same format <input type="datetime-local"> uses), or "". */
  value: string
  onChange: (value: string) => void
  /** Earliest selectable moment. */
  min?: Date
  invalid?: boolean
  disabled?: boolean
  placeholder?: string
  className?: string
}

/** Popover calendar + time input. Shows the viewer's timezone. */
function DateTimePicker({ id, value, onChange, min, invalid, disabled, placeholder = "Pick a date and time", className }: Props) {
  const date = value ? parse(value, FORMAT, new Date()) : undefined
  const valid = date && !isNaN(date.getTime()) ? date : undefined
  const time = valid ? format(valid, "HH:mm") : ""

  function pickDay(day: Date | undefined) {
    if (!day) return
    onChange(`${format(day, "yyyy-MM-dd")}T${time || "09:00"}`)
  }
  function pickTime(t: string) {
    const day = valid ?? new Date()
    if (t) onChange(`${format(day, "yyyy-MM-dd")}T${t}`)
  }

  return (
    <Popover>
      <PopoverTrigger
        id={id}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        className={cn(
          controlBase,
          controlFocus,
          controlDisabled,
          "flex h-11 items-center gap-2 px-3.5 text-left outline-none data-popup-open:border-primary data-popup-open:ring-[3px] data-popup-open:ring-primary/20 aria-invalid:border-danger",
          className,
        )}
      >
        <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className={cn("num flex-1 truncate", !valid && "font-sans text-muted-foreground")}>
          {valid ? format(valid, "d MMM yyyy, HH:mm") : placeholder}
        </span>
        <span className="text-xs text-muted-foreground">{timeZoneLabel()}</span>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-3">
        <Calendar
          mode="single"
          selected={valid}
          defaultMonth={valid ?? min}
          onSelect={pickDay}
          disabled={min ? { before: new Date(min.getFullYear(), min.getMonth(), min.getDate()) } : undefined}
        />
        <div className="mt-2 flex items-center gap-3 border-t border-border pt-3">
          <Clock className="size-4 text-muted-foreground" aria-hidden />
          <input
            type="time"
            aria-label="Time"
            value={time}
            onChange={(e) => pickTime(e.target.value)}
            className="num h-9 flex-1 rounded-lg border border-input bg-card px-2.5 text-sm outline-none hover:border-input-hover focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/20"
          />
          <PopoverClose render={<Button size="sm" />}>Done</PopoverClose>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Times are in your timezone ({timeZoneLabel()}).</p>
      </PopoverContent>
    </Popover>
  )
}

export { DateTimePicker }
