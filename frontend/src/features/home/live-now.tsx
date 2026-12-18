"use client";

import { Gavel } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { AuctionCard, AuctionCardSkeleton } from "@/features/auctions/auction-card";
import { useAuctionList } from "@/features/auctions/queries";

/** Up to four live auctions, ending soonest first. */
export function LiveNow() {
  const { data, isLoading, isError, refetch, dataUpdatedAt } = useAuctionList({
    search: "", category: "", status: "live", ordering: "ending_soon", page: 1,
  });
  const items = data?.results.slice(0, 4) ?? [];

  return (
    <section aria-labelledby="live-h" className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 id="live-h" className="text-3xl font-bold sm:text-4xl">Live now</h2>
          <p className="text-muted-foreground">Bidding is open. Ending soonest first.</p>
        </div>
        <Button variant="secondary" size="sm" nativeButton={false} render={<Link href="/auctions?status=live" />}>
          See all
        </Button>
      </div>
      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="Loading live auctions">
          {[0, 1, 2, 3].map((i) => <AuctionCardSkeleton key={i} />)}
        </div>
      ) : isError ? (
        <ErrorState message="We couldn't load live auctions." onRetry={() => refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={<Gavel aria-hidden />} title="No auctions are live right now">
          <p>Check what&apos;s coming up.</p>
          <Button nativeButton={false} render={<Link href="/auctions" />}>Browse auctions</Button>
        </EmptyState>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((a) => <AuctionCard key={a.id} auction={a} fetchedAt={dataUpdatedAt} />)}
        </div>
      )}
    </section>
  );
}
