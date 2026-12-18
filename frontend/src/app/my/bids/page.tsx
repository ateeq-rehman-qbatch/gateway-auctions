"use client";

import { Gavel } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { LotImage } from "@/components/shared/lot-image";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { formatGBP } from "@/features/auctions/format";
import { useMyBids } from "@/features/auctions/queries";
import { BidStateBadge } from "@/features/auctions/status-badge";

function MyBids() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useMyBids(page);

  return (
    <div className="space-y-6">
      <h2 className="sr-only">My bids</h2>
      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
      ) : isError ? (
        <ErrorState message="We couldn't load your bids." onRetry={() => refetch()} />
      ) : data!.results.length === 0 ? (
        <EmptyState icon={<Gavel aria-hidden />} title="You haven't bid on anything yet">
          <p>Find a lot you like and place your first bid.</p>
          <Button nativeButton={false} render={<Link href="/auctions" />}>Browse auctions</Button>
        </EmptyState>
      ) : (
        <>
          <ul className="grid gap-4 lg:grid-cols-2">
            {data!.results.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/auctions/${b.id}`}
                  className="flex items-center gap-4 rounded-2xl border border-border bg-card p-3 shadow-sm transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md"
                >
                  <LotImage src={b.lot.cover_thumb} alt="" sizes="96px" className="size-24 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="num text-xs text-muted-foreground">Lot {b.lot.lot_number}</p>
                      <BidStateBadge state={b.state} />
                    </div>
                    <p className="truncate font-semibold">{b.lot.title}</p>
                    <p className="num text-sm text-muted-foreground">
                      Your top bid <span className="font-semibold text-foreground">{formatGBP(b.my_highest_bid)}</span> · current {formatGBP(b.current_price ?? b.starting_price)}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={page} hasPrev={!!data!.previous} hasNext={!!data!.next} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

export default function MyBidsPage() {
  return <MyBids />;
}
