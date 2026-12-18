"use client";

import { Clock } from "lucide-react";

import { cn } from "@/lib/utils";
import { formatCountdown, useNow } from "./use-now";

const URGENT_SECONDS = 120;

type Props = {
  endIso: string;
  serverNow: () => number;
  className?: string;
  /** inline: plain text · chip: pill for image overlays · segments: boxed days/hours/min/sec */
  variant?: "inline" | "chip" | "segments";
  large?: boolean;
};

/** Counts down to `endIso` using the server clock (via `serverNow`), so client clock drift is irrelevant. */
export function Countdown({ endIso, serverNow, className, variant, large }: Props) {
  useNow(250);
  const seconds = (Date.parse(endIso) - serverNow()) / 1000;
  const urgent = seconds > 0 && seconds < URGENT_SECONDS;
  const mode = variant ?? (large ? "inline" : "inline");

  if (mode === "segments") return <Segments seconds={seconds} urgent={urgent} className={className} />;

  return (
    <span
      role="timer"
      aria-live="off"
      className={cn(
        "num inline-flex items-center gap-1.5",
        large ? "text-2xl font-semibold" : "text-sm",
        mode === "chip" && "rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm",
        urgent && (mode === "chip" ? "animate-pulse bg-danger text-danger-foreground" : "animate-pulse text-danger-strong"),
        className,
      )}
    >
      <Clock className={large ? "size-5" : "size-3.5"} aria-hidden />
      {formatCountdown(seconds)}
    </span>
  );
}

function Segments({ seconds, urgent, className }: { seconds: number; urgent: boolean; className?: string }) {
  const s = Math.max(0, Math.floor(seconds));
  const parts = [
    { label: "Days", value: Math.floor(s / 86400) },
    { label: "Hours", value: Math.floor((s % 86400) / 3600) },
    { label: "Min", value: Math.floor((s % 3600) / 60) },
    { label: "Sec", value: s % 60 },
  ];
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={formatCountdown(seconds)}
      className={cn("grid grid-cols-4 gap-2", urgent && "animate-pulse", className)}
    >
      {parts.map((p) => (
        <div
          key={p.label}
          className={cn(
            "rounded-xl border px-1 py-2 text-center transition-colors duration-200",
            urgent ? "border-danger/40 bg-danger-soft text-danger-strong" : "border-border bg-muted",
          )}
        >
          <div className="num text-2xl leading-none font-bold">{String(p.value).padStart(2, "0")}</div>
          <div className="mt-1 text-[11px] font-medium tracking-wide uppercase opacity-80">{p.label}</div>
        </div>
      ))}
    </div>
  );
}
