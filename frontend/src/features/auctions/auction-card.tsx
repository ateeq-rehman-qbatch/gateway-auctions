"use client";

import { Gavel } from "lucide-react";
import Link from "next/link";

import { LotImage } from "@/components/shared/lot-image";
import { Skeleton } from "@/components/ui/skeleton";
import { Countdown } from "./countdown";
import { formatGBP } from "./format";
import { EndingSoonBadge, StatusBadge } from "./status-badge";
import type { AuctionListItem } from "./types";

/** `fetchedAt` is when the list was fetched: server-relative countdowns count down from there. */
export function AuctionCard({ auction: a, fetchedAt }: { auction: AuctionListItem; fetchedAt: number }) {
  const price = a.current_price ?? a.starting_price;
  const endMs = fetchedAt + (a.time_remaining ?? 0) * 1000;
  const startMs = fetchedAt + (a.time_until_start ?? 0) * 1000;
  const endingSoon = a.status === "live" && a.time_remaining !== null && a.time_remaining < 3600;
  return (
    <Link
      href={`/auctions/${a.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="relative">
        <LotImage
          src={a.lot.cover_thumb}
          alt=""
          sizes="(min-width: 1280px) 300px, (min-width: 640px) 33vw, 100vw"
          className="aspect-[4/3]"
          imgClassName="transition-transform duration-300 ease-out group-hover:scale-105"
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <StatusBadge status={a.status} outcome={a.outcome} />
          {endingSoon && <EndingSoonBadge />}
        </div>
        <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2">
          {a.status === "live" && <Countdown variant="chip" endIso={new Date(endMs).toISOString()} serverNow={Date.now} />}
          {a.status === "scheduled" && (
            <span className="rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              Starts in <Countdown endIso={new Date(startMs).toISOString()} serverNow={Date.now} className="text-xs" />
            </span>
          )}
          {a.status === "ended" && (
            <span className="rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">Ended</span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="space-y-1">
          <p className="num text-xs text-muted-foreground">Lot {a.lot.lot_number}</p>
          <h3 className="line-clamp-2 min-h-[2.5rem] text-base leading-5 font-semibold">{a.lot.title}</h3>
        </div>
        <div className="mt-auto flex items-end justify-between gap-2">
          <div>
            <p className="text-xs text-muted-foreground">{a.current_price ? "Current bid" : "Starting at"}</p>
            <p className="price text-2xl font-bold">{formatGBP(price)}</p>
          </div>
          <p className="num flex items-center gap-1.5 pb-1 text-sm text-muted-foreground">
            <Gavel className="size-4" aria-hidden />
            {a.bid_count} bid{a.bid_count === 1 ? "" : "s"}
          </p>
        </div>
      </div>
    </Link>
  );
}

export function AuctionCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm" aria-hidden>
      <Skeleton className="aspect-[4/3] rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="mt-4 h-8 w-28" />
      </div>
    </div>
  );
}
