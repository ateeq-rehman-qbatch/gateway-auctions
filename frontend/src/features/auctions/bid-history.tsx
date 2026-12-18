"use client";

import { useRef } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatGBP, formatTime } from "./format";
import type { BidItem } from "./types";

export function BidHistory({ bids }: { bids: BidItem[] }) {
  // Ids present at first render don't animate; later arrivals slide in and glow amber for 2s.
  const initial = useRef<Set<number> | null>(null);
  if (initial.current === null) initial.current = new Set(bids.map((b) => b.id));

  if (bids.length === 0) {
    return <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No bids yet. Be the first.</p>;
  }
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm" aria-live="polite" aria-label="Bid history">
      {bids.map((b, i) => (
        <li
          key={b.id}
          className={cn(
            "flex items-center justify-between gap-3 px-4 py-3 text-sm",
            !initial.current!.has(b.id) && "animate-bid-in",
            i === 0 && "bg-bid/10",
          )}
        >
          <span className="flex min-w-0 items-center gap-3">
            <Avatar name={b.bidder} />
            <span className="truncate font-medium">{b.bidder}</span>
            {i === 0 && <Badge variant="warning">Highest</Badge>}
          </span>
          <span className="flex shrink-0 flex-col items-end sm:flex-row sm:items-baseline sm:gap-4">
            <span className="num text-base font-semibold">{formatGBP(b.amount)}</span>
            <time dateTime={b.created_at} className="num text-xs text-muted-foreground">
              {formatTime(b.created_at)}
            </time>
          </span>
        </li>
      ))}
    </ul>
  );
}
