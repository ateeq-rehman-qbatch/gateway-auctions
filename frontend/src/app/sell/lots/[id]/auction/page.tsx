"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { Container, PageHeader } from "@/components/layout/page";
import { ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-context";
import { RequireAuth } from "@/features/auth/require-auth";
import { useOwnerAuction } from "@/features/auctions/api";
import { AuctionForm } from "@/features/auctions/auction-form";
import { useLot } from "@/features/lots/api";
import { auctionBadge } from "@/features/lots/constants";
import { Badge } from "@/components/ui/badge";

function AuctionSetup() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data: lot, isLoading, error } = useLot(id);
  const { data: auction, isLoading: loadingAuction } = useOwnerAuction(lot?.auction_id);

  if (isLoading || (lot?.auction_id && loadingAuction)) return <Container className="py-10"><Skeleton className="h-96 rounded-2xl" /></Container>;
  if (error || !lot || lot.seller !== user?.id) {
    return (
      <Container className="py-10">
        <ErrorState message="We couldn't find that lot among your lots." />
      </Container>
    );
  }

  const badge = auctionBadge(lot.auction_status, lot.auction_outcome);
  const readOnly = auction && auction.status !== "draft";

  return (
    <Container className="pt-8 lg:pt-12">
      <PageHeader
        className="mb-8"
        breadcrumbs={[{ label: "My lots", href: "/sell/lots" }, { label: `Lot ${lot.lot_number}`, href: `/sell/lots/${lot.id}/edit` }, { label: "Auction" }]}
        title="Set up auction"
        description="Configure pricing and timing, then save a draft or publish."
      />
      {readOnly ? (
        <div className="space-y-3 rounded-2xl border border-border bg-card p-8 shadow-sm">
          <p className="flex items-center gap-2">
            This lot&apos;s auction is <Badge variant={badge.variant}>{badge.label}</Badge> and can no longer be edited.
          </p>
          <Button variant="secondary" nativeButton={false} render={<Link href="/sell/lots" />}>
            Back to my lots
          </Button>
        </div>
      ) : (
        <AuctionForm lot={lot} auction={auction} />
      )}
    </Container>
  );
}

export default function AuctionSetupPage() {
  return (
    <RequireAuth role="seller">
      <AuctionSetup />
    </RequireAuth>
  );
}
