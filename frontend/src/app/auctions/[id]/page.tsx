"use client";

import { Wifi, WifiOff } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { Container } from "@/components/layout/page";
import { ErrorState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BidHistory } from "@/features/auctions/bid-history";
import { BidPanel, type View } from "@/features/auctions/bid-panel";
import { Gallery } from "@/features/auctions/gallery";
import { timeZoneLabel } from "@/features/auctions/format";
import { useAuctionDetail } from "@/features/auctions/queries";
import { useAuctionSocket, type Connection } from "@/features/auctions/use-auction-socket";
import { CATEGORIES, CONDITIONS } from "@/features/lots/constants";

function ConnectionPill({ state }: { state: Connection }) {
  const ok = state === "live";
  return (
    <Badge role="status" variant={ok ? "success" : "warning"} className="px-3 py-1">
      {ok ? <Wifi aria-hidden /> : <WifiOff aria-hidden />}
      {ok ? "Connected" : state === "closed" ? "Offline" : state === "connecting" ? "Connecting..." : "Reconnecting..."}
    </Badge>
  );
}

export default function AuctionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const auctionId = Number(id);
  // isPending (not isLoading): the query is disabled while auth restores, and a disabled query isn't "loading".
  const { data: detail, isPending, isError } = useAuctionDetail(id);
  const { live, connection, serverNow, applyBidResponse } = useAuctionSocket(auctionId);

  if (isPending) {
    return (
      <Container className="grid gap-8 py-8 lg:grid-cols-[1fr_420px] lg:py-12">
        <Skeleton className="aspect-[4/3] rounded-2xl" />
        <Skeleton className="h-[34rem] rounded-2xl" />
      </Container>
    );
  }
  if (isError || !detail) {
    return (
      <Container className="py-16">
        <div className="mx-auto max-w-md space-y-4 text-center">
          <ErrorState message="We couldn't find that auction. It may have been removed or is not public yet." />
          <Button nativeButton={false} render={<Link href="/auctions" />}>Browse auctions</Button>
        </div>
      </Container>
    );
  }

  const lot = detail.lot;
  const view: View = {
    ...detail,
    status: live?.status ?? detail.status,
    outcome: live?.outcome ?? detail.outcome,
    current_price: live ? live.current_price : detail.current_price,
    min_next_bid: live?.min_next_bid ?? detail.min_next_bid,
    bid_count: live?.bid_count ?? detail.bid_count,
    end_time: live?.end_time ?? detail.end_time,
    reserve_met: live?.reserve_met ?? detail.reserve_met,
    extended_count: live?.extended_count ?? detail.extended_count,
    bids: live?.bids ?? detail.bids,
    you_are_highest: live?.you_are_highest ?? false,
    final_price: live?.final_price,
    winner: live?.winner,
    won: live?.won,
    lastExtendedAt: live?.lastExtendedAt,
  };
  const categoryLabel = CATEGORIES.find((c) => c.value === lot.category)?.label ?? lot.category;
  const conditionLabel = CONDITIONS.find((c) => c.value === lot.condition)?.label ?? lot.condition;

  return (
    <Container className="space-y-6 py-6 pb-28 lg:space-y-8 lg:py-10 lg:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Auctions", href: "/auctions" }, { label: categoryLabel, href: `/auctions` }, { label: lot.title }]} />
        <ConnectionPill state={connection} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_420px] lg:gap-x-10 lg:gap-y-10">
        <div className="lg:col-start-1 lg:row-start-1">
          <Gallery images={lot.images} title={lot.title} />
        </div>

        <div className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <BidPanel
            auctionId={auctionId}
            lotNumber={lot.lot_number}
            title={lot.title}
            sellerId={lot.seller}
            view={view}
            startTime={detail.start_time}
            bidIncrement={detail.bid_increment}
            isWinnerFromServer={detail.is_winner}
            serverNow={serverNow}
            onBidPlaced={applyBidResponse}
          />
        </div>

        <div className="space-y-10 lg:col-start-1 lg:row-start-2">
          <section aria-labelledby="desc-h" className="space-y-4">
            <h2 id="desc-h" className="text-2xl font-bold">Description</h2>
            <p className="whitespace-pre-line text-muted-foreground">{lot.description}</p>
            <Card className="p-5">
              <dl className="grid grid-cols-2 gap-5 text-sm sm:grid-cols-3">
                <Detail label="Category" value={categoryLabel} />
                <Detail label="Condition" value={conditionLabel} />
                <Detail label="Part number" value={lot.part_number || "—"} />
                <Detail label="Seller" value={detail.seller.company_name} />
                <Detail label="VAT rate" value={`${lot.vat_rate}%`} />
                <Detail label="Lot number" value={String(lot.lot_number)} num />
              </dl>
            </Card>
          </section>

          <section aria-labelledby="bids-h" className="space-y-4">
            <h2 id="bids-h" className="text-2xl font-bold">
              Bid history <span className="font-sans text-sm font-normal tracking-normal text-muted-foreground">(times in {timeZoneLabel()})</span>
            </h2>
            <BidHistory bids={view.bids} />
          </section>
        </div>
      </div>
    </Container>
  );
}

function Detail({ label, value, num }: { label: string; value: string; num?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={num ? "num font-semibold" : "font-semibold"}>{value}</dd>
    </div>
  );
}
