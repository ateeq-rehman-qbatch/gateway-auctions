"use client";

import { CheckCircle2, Loader2, Trophy, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { useAuth } from "@/features/auth/auth-context";
import { ApiError } from "@/lib/api";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Countdown } from "./countdown";
import { formatDateTime, formatGBP } from "./format";
import { fromCents, isMoney, toCents } from "./money";
import { usePlaceBid } from "./queries";
import { DownloadPdfButton } from "@/features/invoices/download-button";
import { useInvoiceForAuction } from "@/features/invoices/api";
import { StatusBadge } from "./status-badge";
import { useMediaQuery } from "./use-media-query";
import type { AuctionDetail, LiveState, PlaceBidResponse } from "./types";

export type View = Omit<AuctionDetail, "lot" | "seller" | "bids"> & LiveState & { won?: boolean };

/** True for ~1s after `value` changes (not on first render): drives the amber price flash. */
function useFlashOnChange(value: string) {
  const [flash, setFlash] = useState(false);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 1100);
    return () => clearTimeout(t);
  }, [value]);
  return flash;
}

type Props = {
  auctionId: number;
  lotNumber: number;
  title: string;
  sellerId: number;
  view: View;
  startTime: string;
  bidIncrement: string;
  isWinnerFromServer: boolean;
  serverNow: () => number;
  onBidPlaced: (res: PlaceBidResponse) => void;
};

export function BidPanel(p: Props) {
  const { user, loading } = useAuth();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [sheetOpen, setSheetOpen] = useState(false);
  const { view: v } = p;
  const isOwner = user?.id === p.sellerId;
  const live = v.status === "live";
  const canBid = live && !loading && !!user && !isOwner && user.role === "buyer";
  const readOnlyText = !live || loading || !user ? null : isOwner
    ? "This is your lot. Bidding is disabled for the seller."
    : user.role !== "buyer" ? "Only buyer accounts can place bids." : null;
  const loginHref = `/login?next=/auctions/${p.auctionId}`;
  const price = formatGBP(v.current_price ?? v.starting_price);
  const flash = useFlashOnChange(price);

  const summary = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="num text-sm text-muted-foreground">Lot {p.lotNumber}</p>
        <StatusBadge status={v.status} outcome={v.outcome} />
      </div>
      <h1 className="text-2xl leading-tight font-bold">{p.title}</h1>
      {v.status === "ended" ? (
        <EndedState v={v} won={!!(v.won || p.isWinnerFromServer)} auctionId={p.auctionId} />
      ) : (
        <>
          <div>
            <p className="text-sm text-muted-foreground">{v.current_price ? "Current bid" : "Starting price"}</p>
            {/* Announced politely whenever a bid changes the price. */}
            <div aria-live="polite" aria-atomic="true">
              <p className={cn("num -mx-2 w-fit rounded-xl px-2 text-[40px] leading-tight font-bold", flash && "animate-flash")}>
                <span className="sr-only">{v.current_price ? "Current bid " : "Starting price "}</span>
                {price}
              </p>
              <span className="sr-only">{v.bid_count} bids. {v.reserve_met ? "Reserve met." : "Reserve not met."}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <Badge variant={v.reserve_met ? "success" : "warning"}>{v.reserve_met ? "Reserve met" : "Reserve not met"}</Badge>
              <span className="num text-muted-foreground">
                {v.bid_count} bid{v.bid_count === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {v.status === "scheduled" ? (
              <div className="rounded-xl bg-muted p-3 text-sm">
                Starts in <Countdown endIso={p.startTime} serverNow={p.serverNow} className="font-semibold" />
                <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(p.startTime)}</p>
              </div>
            ) : (
              <Countdown variant="segments" endIso={v.end_time} serverNow={p.serverNow} />
            )}
            <p className="text-xs text-muted-foreground">Ends {formatDateTime(v.end_time)}</p>
            {v.lastExtendedAt && Date.now() - v.lastExtendedAt < 8000 && (
              <p role="status" className="text-xs font-semibold text-danger-strong">Last-minute bid: time extended by 2 minutes</p>
            )}
          </div>
          {readOnlyText && <ReadOnly text={readOnlyText} />}
        </>
      )}
    </>
  );

  if (isDesktop) {
    return (
      <section aria-label="Bidding" className="relative space-y-5 overflow-hidden rounded-2xl border border-border bg-card p-6 pt-7 shadow-md">
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-brand" />
        {summary}
        {live && !loading && !user && (
          <Button className="w-full" size="lg" nativeButton={false} render={<Link href={loginHref} />}>
            Log in to bid
          </Button>
        )}
        {canBid && <BidForm {...p} />}
      </section>
    );
  }

  // Mobile: summary in the page, bidding in a sheet opened from a sticky bottom bar.
  return (
    <>
      <section aria-label="Auction summary" className="relative space-y-4 overflow-hidden rounded-2xl border border-border bg-card p-5 pt-6 shadow-md">
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-brand" />
        {summary}
      </section>
      {live && !loading && (canBid || !user) && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-border bg-background/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-lg backdrop-blur-md">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">{v.current_price ? "Current bid" : "Starting price"}</p>
            <p className="num truncate text-xl font-bold">{price}</p>
          </div>
          {!user ? (
            <Button size="lg" nativeButton={false} render={<Link href={loginHref} />}>Log in to bid</Button>
          ) : v.you_are_highest ? (
            <span role="status" className="rounded-lg bg-success-soft px-3 py-2 text-sm font-semibold text-success-strong">You&apos;re highest</span>
          ) : (
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger render={<Button variant="accent" size="lg" className="min-w-28" />}>Bid</SheetTrigger>
              <SheetContent title="Place a bid" description={`Lot ${p.lotNumber}: ${p.title}`}>
                <p className="mb-4 text-sm text-muted-foreground">
                  Current bid <strong className="text-foreground">{price}</strong> · ends in{" "}
                  <Countdown endIso={v.end_time} serverNow={p.serverNow} className="font-semibold text-foreground" />
                </p>
                <BidForm {...p} onBidPlaced={(res) => { p.onBidPlaced(res); setSheetOpen(false); }} />
              </SheetContent>
            </Sheet>
          )}
        </div>
      )}
    </>
  );
}

function ReadOnly({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{text}</p>;
}

function WonBanner({ auctionId }: { auctionId: number }) {
  const { data: invoice, isError } = useInvoiceForAuction(auctionId, true);
  const ready = !!invoice?.pdf_ready;
  return (
    <div role="status" className="flex flex-col gap-3 rounded-2xl bg-success-deep p-5 text-white shadow-md">
      <div className="flex items-center gap-3 font-heading text-2xl font-bold">
        <span className="grid size-11 place-items-center rounded-full bg-white/20">
          <Trophy className="size-6" aria-hidden />
        </span>
        You won!
      </div>
      {ready ? (
        <>
          <p className="text-sm text-white/90">
            Congratulations. Invoice <span className="num">{invoice.number}</span> · <span className="num">{formatGBP(invoice.total)}</span> including premium and VAT.
          </p>
          <DownloadPdfButton invoice={invoice} variant="secondary" label="Download invoice" />
        </>
      ) : (
        <p className="flex items-center gap-2 text-sm text-white/90">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {isError ? "Still working on your invoice..." : "Preparing your invoice..."}
        </p>
      )}
    </div>
  );
}

function EndedState({ v, won, auctionId }: { v: View; won: boolean; auctionId: number }) {
  const sold = v.outcome === "sold";
  return (
    <div className="space-y-4">
      {won && <WonBanner auctionId={auctionId} />}
      <div className="flex items-start gap-3 rounded-2xl bg-muted p-4">
        {sold ? <CheckCircle2 className="mt-0.5 size-6 text-success" aria-hidden /> : <XCircle className="mt-0.5 size-6 text-muted-foreground" aria-hidden />}
        <div>
          <p className="num font-heading text-xl font-semibold">
            {sold
              ? `Sold for ${formatGBP(v.final_price ?? v.current_price ?? "0")}`
              : v.bid_count > 0
                ? "Ended, reserve not met"
                : "Ended with no bids"}
          </p>
          <p className="num text-sm text-muted-foreground">
            {sold && v.winner ? `Won by ${v.winner} · ` : ""}
            {v.bid_count} bid{v.bid_count === 1 ? "" : "s"}
          </p>
        </div>
      </div>
    </div>
  );
}

function BidForm(p: Props) {
  const v = p.view;
  const place = usePlaceBid(p.auctionId);
  const [amount, setAmount] = useState(v.min_next_bid);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep the field at or above the (moving) minimum.
  useEffect(() => {
    setAmount((a) => (isMoney(a) && toCents(a) >= toCents(v.min_next_bid) ? a : v.min_next_bid));
    setConfirming(false);
  }, [v.min_next_bid]);

  const minC = toCents(v.min_next_bid);
  const incC = toCents(p.bidIncrement);
  const valid = isMoney(amount) && toCents(amount) >= minC;
  const quick = [1, 2, 5].map((k) => ({ k, value: fromCents(minC + k * incC) }));

  async function submit() {
    setError(null);
    try {
      const res = await place.mutateAsync(amount);
      p.onBidPlaced(res);
      toast.success("You're the highest bidder", { description: `Your bid of ${formatGBP(res.bid.amount)} was placed.` });
    } catch (e) {
      setError(e instanceof ApiError && (e.data as { detail?: string })?.detail ? (e.data as { detail: string }).detail : e instanceof ApiError && e.fieldErrors.amount ? e.fieldErrors.amount : "Could not place the bid. Please try again.");
    } finally {
      setConfirming(false);
    }
  }

  if (v.you_are_highest) {
    return (
      <p role="status" className="rounded-xl bg-success-soft p-4 text-sm font-semibold text-success-strong shadow-[0_0_18px_hsl(var(--glow)/0.3)]">
        You are the highest bidder. We&apos;ll tell you if someone outbids you.
      </p>
    );
  }

  const invalid = !valid && amount !== "";
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) setConfirming(true);
      }}
    >
      <Field
        label="Your bid"
        htmlFor="bid-amount"
        hint={`Minimum bid ${formatGBP(v.min_next_bid)}. Bids rise by ${formatGBP(p.bidIncrement)}.`}
        error={invalid ? `Enter an amount of at least ${formatGBP(v.min_next_bid)}.` : undefined}
      >
        <MoneyInput
          id="bid-amount"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setError(null);
            setConfirming(false);
          }}
          aria-invalid={invalid || error ? true : undefined}
          aria-describedby="bid-amount-hint bid-amount-error"
          className="h-14"
          inputClassName="text-xl font-semibold"
        />
      </Field>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Quick bids">
        {quick.map(({ k, value }) => (
          <Button key={k} type="button" variant="secondary" aria-pressed={amount === value} className={cn("h-14 flex-col gap-0 leading-tight", amount === value && "border-primary bg-primary-soft/50")} onClick={() => { setAmount(value); setConfirming(false); }}>
            <span className="num">+{formatGBP(k * incC / 100).replace(".00", "")}</span>
            <span className="num text-xs font-normal text-muted-foreground">{formatGBP(value)}</span>
          </Button>
        ))}
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={!valid}>
        Place bid
      </Button>

      <Sheet open={confirming} onOpenChange={setConfirming}>
        <SheetContent side="center" title={`Bid ${formatGBP(amount || "0")}?`} description={`You are bidding on lot ${p.lotNumber}: ${p.title}. Bids are binding and cannot be withdrawn.`}>
          <div className="flex justify-end gap-2">
            <SheetClose render={<Button type="button" variant="secondary" disabled={place.isPending} />}>Back</SheetClose>
            <Button type="button" variant="accent" loading={place.isPending} onClick={submit}>
              Confirm bid
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </form>
  );
}
