"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarClock, Clock, Gavel, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { ActionBar } from "@/components/layout/action-bar";
import { LotImage } from "@/components/shared/lot-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field } from "@/components/ui/field";
import { RadioCard } from "@/components/ui/radio";
import { FormField } from "@/features/auth/form-field";
import type { Lot } from "@/features/lots/types";
import { ApiError } from "@/lib/api";
import { useSaveAuction, type AuctionPayload, type OwnerAuction } from "./api";
import { formatDateTime, formatGBP, humanDuration, toLocalInput, userTimeZone } from "./format";
import { Countdown } from "./countdown";

const money = (label: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, `${label} must be an amount like 100 or 100.50`)
    .refine((v) => Number(v) > 0, `${label} must be more than 0`);

const schema = z
  .object({
    starting_price: money("Starting price"),
    bid_increment: money("Bid increment"),
    reserve_price: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d+(\.\d{1,2})?$/.test(v), "Reserve must be an amount like 250.00"),
    start_mode: z.enum(["now", "schedule"]),
    start_at: z.string(),
    end_preset: z.enum(["1", "3", "7", "custom"]),
    end_at: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.reserve_price && Number(v.reserve_price) < Number(v.starting_price)) {
      ctx.addIssue({ code: "custom", path: ["reserve_price"], message: "Reserve must be at least the starting price" });
    }
    if (v.start_mode === "schedule" && !v.start_at) {
      ctx.addIssue({ code: "custom", path: ["start_at"], message: "Pick a start date and time" });
    }
    if (v.end_preset === "custom" && !v.end_at) {
      ctx.addIssue({ code: "custom", path: ["end_at"], message: "Pick an end date and time" });
    }
  });
type Values = z.infer<typeof schema>;

const PRESETS = [
  { value: "1", label: "1 day" },
  { value: "3", label: "3 days" },
  { value: "7", label: "7 days" },
  { value: "custom", label: "Custom" },
] as const;

function resolveTimes(v: Values, now = new Date()) {
  const start = v.start_mode === "now" ? now : new Date(v.start_at);
  const end =
    v.end_preset === "custom"
      ? new Date(v.end_at)
      : new Date(start.getTime() + Number(v.end_preset) * 86_400_000);
  return { start, end };
}

export function AuctionForm({ lot, auction }: { lot: Lot; auction?: OwnerAuction }) {
  const router = useRouter();
  const save = useSaveAuction(lot.id, auction?.id);
  const intent = useRef<"draft" | "publish">("publish");

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      starting_price: auction?.starting_price ?? "",
      bid_increment: auction?.bid_increment ?? "5.00",
      reserve_price: auction?.reserve_price ?? "",
      start_mode: auction && new Date(auction.start_time) > new Date() ? "schedule" : "now",
      start_at: auction ? toLocalInput(new Date(auction.start_time)) : "",
      end_preset: auction ? "custom" : "7",
      end_at: auction ? toLocalInput(new Date(auction.end_time)) : "",
    },
  });
  const w = useWatch({ control });

  async function onSubmit(v: Values) {
    const { start, end } = resolveTimes(v);
    const payload: AuctionPayload = {
      starting_price: v.starting_price,
      bid_increment: v.bid_increment,
      reserve_price: v.reserve_price || null,
      end_time: end.toISOString(),
      publish: intent.current === "publish",
    };
    if (v.start_mode === "schedule") payload.start_time = start.toISOString();
    else payload.start_time = new Date().toISOString();
    try {
      await save.mutateAsync(payload);
      toast.success(intent.current === "publish" ? "Auction published." : "Draft saved.");
      router.push("/sell/lots");
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) {
        let shown = false;
        for (const [name, message] of Object.entries(e.fieldErrors)) {
          if (name in schema.shape) {
            setError(name as keyof Values, { message });
          } else if (name === "end_time") {
            setError("end_at", { message });
            if (w.end_preset !== "custom") toast.error(message);
          } else if (name === "start_time") {
            setError("start_at", { message });
            if (w.start_mode !== "schedule") toast.error(message);
          } else {
            toast.error(message);
          }
          shown = true;
        }
        if (!shown) toast.error("Please check the form and try again.");
      } else {
        toast.error("Something went wrong. Please try again.");
      }
    }
  }

  const busy = isSubmitting || save.isPending;
  const submitAs = (kind: "draft" | "publish") => () => {
    intent.current = kind;
    return handleSubmit(onSubmit)();
  };

  // Live summary
  const parsed = schema.safeParse({ ...w, start_at: w.start_at ?? "", end_at: w.end_at ?? "" });
  const times =
    parsed.success || (w.start_mode === "now" || w.start_at) && (w.end_preset !== "custom" || w.end_at)
      ? resolveTimes(w as Values)
      : null;
  const validTimes = times && !isNaN(times.start.getTime()) && !isNaN(times.end.getTime()) ? times : null;
  const tz = userTimeZone();
  const cover = lot.images[0];

  const startOk = w.start_mode === "now" ? "Immediately" : validTimes ? formatDateTime(validTimes.start) : "—";
  const previewPrice = w.starting_price && !errors.starting_price && Number(w.starting_price) > 0 ? w.starting_price : null;
  const minDate = new Date();

  return (
    <form onSubmit={(e) => e.preventDefault()} noValidate>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Pricing</CardTitle>
              <CardDescription>What bidders pay, and the optional hidden reserve.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField money label="Starting price" placeholder="100.00" error={errors.starting_price} {...register("starting_price")} />
                <FormField money label="Bid increment" error={errors.bid_increment} {...register("bid_increment")} />
              </div>
              <FormField
                money
                label="Reserve price"
                optional
                hint="Hidden from bidders. If bidding ends below it, the lot is not sold."
                error={errors.reserve_price}
                {...register("reserve_price")}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Timing</CardTitle>
              <CardDescription>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5" aria-hidden /> Times are shown in your local timezone ({tz}).
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium">Start</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <RadioCard value="now" title="Start now" description="Goes live as soon as you publish." icon={<Zap />} {...register("start_mode")} />
                  <RadioCard value="schedule" title="Schedule" description="Pick a future start time." icon={<CalendarClock />} {...register("start_mode")} />
                </div>
                {w.start_mode === "schedule" && (
                  <Field label="Start date and time" htmlFor="start_at" error={errors.start_at?.message}>
                    <Controller
                      control={control}
                      name="start_at"
                      render={({ field }) => (
                        <DateTimePicker id="start_at" value={field.value} onChange={field.onChange} min={minDate} invalid={!!errors.start_at} />
                      )}
                    />
                  </Field>
                )}
              </fieldset>

              <fieldset className="space-y-3">
                <legend className="text-sm font-medium">End</legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {PRESETS.map((p) => (
                    <RadioCard key={p.value} value={p.value} title={p.label} className="items-center" {...register("end_preset")} />
                  ))}
                </div>
                {w.end_preset === "custom" && (
                  <Field label="End date and time" htmlFor="end_at" error={errors.end_at?.message}>
                    <Controller
                      control={control}
                      name="end_at"
                      render={({ field }) => (
                        <DateTimePicker id="end_at" value={field.value} onChange={field.onChange} min={minDate} invalid={!!errors.end_at} />
                      )}
                    />
                  </Field>
                )}
                {w.end_preset !== "custom" && errors.end_at && (
                  <p role="alert" className="text-[13px] font-medium text-danger-strong">{errors.end_at.message}</p>
                )}
              </fieldset>
            </CardContent>
          </Card>
        </div>

        <aside aria-label="Listing preview" className="space-y-4 lg:sticky lg:top-24">
          <p className="text-sm font-semibold">Live preview</p>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-md">
            <div className="relative">
              <LotImage src={cover?.web ?? cover?.thumb} alt="" sizes="380px" className="aspect-[4/3]" />
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute top-3 left-3">
                <Badge variant={w.start_mode === "now" ? "success" : "info"}>{w.start_mode === "now" ? "Live" : "Scheduled"}</Badge>
              </div>
              {validTimes && validTimes.end > validTimes.start && (
                <div className="absolute right-3 bottom-3">
                  <span className="rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                    <Countdown endIso={validTimes.end.toISOString()} serverNow={Date.now} className="text-xs" />
                  </span>
                </div>
              )}
            </div>
            <div className="space-y-3 p-4">
              <div>
                <p className="num text-xs text-muted-foreground">Lot {lot.lot_number}</p>
                <p className="line-clamp-2 font-semibold">{lot.title}</p>
                <p className="truncate text-xs text-muted-foreground">{lot.vendor_name}</p>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Starting at</p>
                  <p className="price text-2xl font-bold">{previewPrice ? formatGBP(previewPrice) : "£—"}</p>
                </div>
                <p className="num flex items-center gap-1.5 pb-1 text-sm text-muted-foreground">
                  <Gavel className="size-4" aria-hidden /> 0 bids
                </p>
              </div>
            </div>
          </div>

          <Card className="bg-primary-soft/30">
            <CardHeader>
              <CardTitle className="text-base">Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <Row label="Bids rise by" value={w.bid_increment && Number(w.bid_increment) > 0 ? formatGBP(w.bid_increment) : "—"} />
                <Row label="Reserve" value={w.reserve_price && Number(w.reserve_price) > 0 ? `${formatGBP(w.reserve_price)} (hidden)` : "None"} />
                <Row label="Opens" value={startOk} />
                <Row label="Closes" value={validTimes ? formatDateTime(validTimes.end) : "—"} />
                <Row
                  label="Runs for"
                  value={validTimes && validTimes.end > validTimes.start ? humanDuration(validTimes.end.getTime() - validTimes.start.getTime()) : "—"}
                />
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">Bids in the last 2 minutes extend the end time by 2 minutes.</p>
            </CardContent>
          </Card>
        </aside>
      </div>

      <ActionBar>
        <Button type="button" variant="secondary" disabled={busy} loading={busy && intent.current === "draft"} onClick={submitAs("draft")}>
          Save as draft
        </Button>
        <Button type="button" disabled={busy} loading={busy && intent.current === "publish"} onClick={submitAs("publish")}>
          Publish auction
        </Button>
      </ActionBar>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="num text-right font-medium">{value}</dd>
    </div>
  );
}
