"use client";

import { Pencil, Settings2 } from "lucide-react";
import Link from "next/link";

import { LotImage } from "@/components/shared/lot-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CancelAuctionButton } from "@/features/auctions/cancel-button";
import { auctionBadge } from "./constants";
import type { Lot } from "./types";

export function LotCard({ lot }: { lot: Lot }) {
  const badge = auctionBadge(lot.auction_status, lot.auction_outcome);
  const cover = lot.images[0];
  const status = lot.auction_status;
  const canCancel = !!lot.auction_id && (status === "draft" || status === "scheduled" || status === "live");
  const canSetup = status === null || status === "draft";

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md">
      <LotImage
        src={cover?.thumb}
        alt={`Cover photo of ${lot.title}`}
        sizes="(min-width: 1280px) 300px, (min-width: 640px) 33vw, 100vw"
        className="aspect-[4/3]"
      />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="num text-sm text-muted-foreground">Lot {lot.lot_number}</span>
          <Badge variant={badge.variant}>{badge.label}</Badge>
        </div>
        <h3 className="line-clamp-2 text-base leading-5 font-semibold">{lot.title}</h3>
        <div className="mt-auto flex gap-2 pt-1 *:flex-1">
          <Button variant="secondary" size="sm" leftIcon={<Pencil />} nativeButton={false} render={<Link href={`/sell/lots/${lot.id}/edit`} />}>
            Edit
          </Button>
          {canSetup && (
            <Button size="sm" leftIcon={<Settings2 />} nativeButton={false} render={<Link href={`/sell/lots/${lot.id}/auction`} />}>
              {status === "draft" ? "Edit auction" : "Set up auction"}
            </Button>
          )}
          {canCancel && <CancelAuctionButton auctionId={lot.auction_id!} />}
        </div>
      </div>
    </article>
  );
}
