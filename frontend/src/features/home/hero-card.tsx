"use client";

import { Gavel } from "lucide-react";
import Link from "next/link";

import { LotImage } from "@/components/shared/lot-image";
import { Skeleton } from "@/components/ui/skeleton";
import { Countdown } from "@/features/auctions/countdown";
import { formatGBP } from "@/features/auctions/format";
import { useAuctionList } from "@/features/auctions/queries";

const LiveDot = () => (
  <span className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success-strong shadow-[0_0_14px_hsl(var(--glow)/0.45)]">
    <span className="relative flex size-2"><span className="absolute size-full animate-ping-soft rounded-full bg-success opacity-70" /><span className="relative size-2 rounded-full bg-success" /></span>
    Live
  </span>
);

/** Hero preview: the real live auction that is ending soonest (shares its query cache with "Live now"). */
export function HeroCard() {
  const { data, isLoading, dataUpdatedAt } = useAuctionList({
    search: "", category: "", status: "live", ordering: "ending_soon", page: 1,
  });
  const a = data?.results[0];

  return (
    <div className="relative mx-auto hidden w-full max-w-sm lg:block">
      <div aria-hidden className="absolute -inset-4 rounded-[2rem] bg-gradient-brand opacity-15 blur-2xl" />
      {isLoading ? (
        <div aria-hidden className="relative rotate-2 rounded-3xl border border-border bg-card p-5 shadow-lg">
          <Skeleton className="aspect-[4/3] rounded-2xl" />
          <Skeleton className="mt-4 h-3 w-16" />
          <Skeleton className="mt-2 h-5 w-3/4" />
          <Skeleton className="mt-4 h-9 w-32" />
        </div>
      ) : a ? (
        <Link
          href={`/auctions/${a.id}`}
          className="relative block rotate-2 rounded-3xl border border-border bg-card p-5 shadow-lg transition-transform duration-200 hover:rotate-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <div className="relative overflow-hidden rounded-2xl">
            <LotImage src={a.lot.cover_thumb} alt="" sizes="384px" className="aspect-[4/3]" />
            <LiveDot />
            <span className="absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              Ending soon
            </span>
          </div>
          <p className="num mt-4 text-xs text-muted-foreground">Lot {a.lot.lot_number}</p>
          <p className="line-clamp-1 font-semibold">{a.lot.title}</p>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <p className="text-xs text-muted-foreground">{a.current_price ? "Current bid" : "Starting at"}</p>
              <p className="price text-3xl font-bold">{formatGBP(a.current_price ?? a.starting_price)}</p>
              <p className="num mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Gavel className="size-4" aria-hidden />
                {a.bid_count} bid{a.bid_count === 1 ? "" : "s"}
              </p>
            </div>
            <Countdown
              endIso={new Date(dataUpdatedAt + (a.time_remaining ?? 0) * 1000).toISOString()}
              serverNow={Date.now}
              className="rounded-xl bg-bid/20 px-3 py-1.5 text-sm font-semibold"
            />
          </div>
        </Link>
      ) : (
        <div aria-hidden className="relative rotate-2 rounded-3xl border border-border bg-card p-5 shadow-lg">
          <div className="grid aspect-[4/3] place-items-center rounded-2xl bg-gradient-brand-soft">
            <Gavel className="size-20 text-primary-strong opacity-60" />
          </div>
          <p className="mt-4 font-semibold">No auctions are live right now</p>
          <p className="text-sm text-muted-foreground">Check back soon.</p>
        </div>
      )}
    </div>
  );
}
