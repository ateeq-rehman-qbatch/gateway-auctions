"use client";

import { CalendarClock, FilePen, PackageOpen, Plus, Radio, Receipt } from "lucide-react";
import Link from "next/link";

import { LotImage } from "@/components/shared/lot-image";
import { PageHeader } from "@/components/layout/page";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Countdown } from "@/features/auctions/countdown";
import { CancelAuctionButton } from "@/features/auctions/cancel-button";
import { formatDateTime, formatGBP } from "@/features/auctions/format";
import { auctionBadge } from "@/features/lots/constants";
import { useSellerSummary, type SellerRow, type SellerSummary } from "./api";

const TILES = [
  { key: "draft", label: "Draft", icon: FilePen, tint: "bg-muted text-muted-foreground" },
  { key: "scheduled", label: "Scheduled", icon: CalendarClock, tint: "bg-info-soft text-info-strong" },
  { key: "live", label: "Live", icon: Radio, tint: "bg-success-soft text-success-strong" },
  { key: "sold", label: "Sold", icon: Receipt, tint: "bg-primary-soft text-primary-strong" },
] as const;

export function SellerDashboard() {
  const { data, isLoading, isError, refetch, dataUpdatedAt } = useSellerSummary();

  return (
    <div className="space-y-8">
      <PageHeader
        title="Seller dashboard"
        description="Your lots and auctions at a glance."
        actions={
          <>
            <Button variant="secondary" leftIcon={<Receipt aria-hidden />} nativeButton={false} render={<Link href="/sell/sales" />}>
              Sales
            </Button>
            <Button leftIcon={<Plus aria-hidden />} nativeButton={false} render={<Link href="/sell/new" />}>
              New lot
            </Button>
          </>
        }
      />

      {isError ? (
        <ErrorState message="We couldn't load your dashboard." onRetry={() => refetch()} />
      ) : (
        <>
          <Tiles counts={data?.counts} loading={isLoading} />
          <LotsTable data={data} loading={isLoading} fetchedAt={dataUpdatedAt} />
        </>
      )}
    </div>
  );
}

function Tiles({ counts, loading }: { counts?: SellerSummary["counts"]; loading: boolean }) {
  return (
    <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-busy={loading}>
      {TILES.map(({ key, label, icon: Icon, tint }) => (
        <div key={key} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <span className={cn("grid size-12 shrink-0 place-items-center rounded-full", tint)}>
            <Icon className="size-5" aria-hidden />
          </span>
          <div>
            <dd className="num font-heading text-3xl leading-none font-bold">
              {loading || !counts ? <Skeleton className="h-8 w-10" /> : counts[key]}
            </dd>
            <dt className="mt-1 text-sm text-muted-foreground">{label}</dt>
          </div>
        </div>
      ))}
    </dl>
  );
}

function LotsTable({ data, loading, fetchedAt }: { data?: SellerSummary; loading: boolean; fetchedAt: number }) {
  if (loading || !data) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Loading lots">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
      </div>
    );
  }
  if (data.lots.length === 0) {
    return (
      <EmptyState icon={<PackageOpen aria-hidden />} title="No lots yet">
        <p>Create your first lot, then set up its auction.</p>
        <Button leftIcon={<Plus aria-hidden />} nativeButton={false} render={<Link href="/sell/new" />}>New lot</Button>
      </EmptyState>
    );
  }
  return (
    <section aria-labelledby="lots-h" className="space-y-4">
      <h2 id="lots-h" className="text-2xl font-bold">Your lots</h2>
      <Table>
        <THead>
          <TR className="hover:bg-muted">
            <TH className="w-[34%]">Lot</TH>
            <TH>Status</TH>
            <TH align="right">Price</TH>
            <TH align="right">Bids</TH>
            <TH>Time left</TH>
            <TH align="right"><span className="sr-only">Actions</span></TH>
          </TR>
        </THead>
        <TBody>
          {data.lots.map((r) => (
            <TR key={r.lot_id}>
              <TD className="max-sm:justify-start max-sm:text-left"><LotCell row={r} /></TD>
              <TD label="Status"><StatusCell row={r} /></TD>
              <TD label="Price" numeric className="font-semibold">{priceText(r)}</TD>
              <TD label="Bids" numeric>{r.bid_count}</TD>
              <TD label="Time left"><TimeCell row={r} fetchedAt={fetchedAt} /></TD>
              <TD className="max-sm:justify-start max-sm:text-left"><Actions row={r} /></TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </section>
  );
}

const priceText = (r: SellerRow) =>
  r.current_price ? formatGBP(r.current_price) : r.starting_price ? `${formatGBP(r.starting_price)} start` : "—";

function LotCell({ row: r }: { row: SellerRow }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <LotImage src={r.cover_thumb} alt="" sizes="48px" className="size-12 shrink-0 rounded-lg" />
      <div className="min-w-0">
        <p className="num text-xs text-muted-foreground">Lot {r.lot_number}</p>
        <p className="line-clamp-2 font-semibold">{r.title}</p>
      </div>
    </div>
  );
}

function StatusCell({ row: r }: { row: SellerRow }) {
  const b = auctionBadge(r.status, r.outcome);
  return <Badge variant={b.variant}>{b.label}</Badge>;
}

function TimeCell({ row: r, fetchedAt }: { row: SellerRow; fetchedAt: number }) {
  if (r.status === "live" && r.time_remaining !== null) {
    return <Countdown endIso={new Date(fetchedAt + r.time_remaining * 1000).toISOString()} serverNow={Date.now} />;
  }
  if (r.status === "scheduled" && r.end_time) {
    return <span className="text-xs text-muted-foreground">Ends {formatDateTime(r.end_time)}</span>;
  }
  return <span className="text-muted-foreground">—</span>;
}

function Actions({ row: r }: { row: SellerRow }) {
  const canCancel = r.auction_id !== null && r.bid_count === 0 && (r.status === "draft" || r.status === "scheduled" || r.status === "live");
  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
      <Button variant="secondary" size="sm" nativeButton={false} render={<Link href={`/sell/lots/${r.lot_id}/edit`} />}>
        Edit<span className="sr-only"> lot {r.lot_number}</span>
      </Button>
      {(r.status === null || r.status === "draft") && (
        <Button size="sm" nativeButton={false} render={<Link href={`/sell/lots/${r.lot_id}/auction`} />}>
          {r.status === null ? "Set up auction" : "Edit auction"}<span className="sr-only"> for lot {r.lot_number}</span>
        </Button>
      )}
      {r.auction_id !== null && r.status !== null && r.status !== "draft" && r.status !== "cancelled" && (
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`/auctions/${r.auction_id}`} />}>
          View<span className="sr-only"> auction for lot {r.lot_number}</span>
        </Button>
      )}
      {r.status === "ended" && r.outcome === "sold" && (
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/sell/sales" />}>Invoice</Button>
      )}
      {canCancel && <CancelAuctionButton auctionId={r.auction_id!} />}
    </div>
  );
}
