import { Clock, Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { AuctionStatus, MyBid, Outcome } from "./types";

/** Live (emerald, pulsing dot, soft amber glow), Scheduled (sky), Sold (primary), Unsold (slate). */
export function StatusBadge({ status, outcome }: { status: AuctionStatus; outcome?: Outcome }) {
  if (status === "live") {
    return (
      <Badge variant="success" className="gap-2 shadow-[0_0_14px_hsl(var(--glow)/0.45)]">
        <span className="relative flex size-2" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping-soft rounded-full bg-success opacity-70" />
          <span className="relative inline-flex size-2 rounded-full bg-success" />
        </span>
        Live
      </Badge>
    );
  }
  if (status === "scheduled") return <Badge variant="info">Scheduled</Badge>;
  if (status === "ended") {
    return outcome === "sold" ? <Badge variant="primary">Sold</Badge> : <Badge variant="neutral">Unsold</Badge>;
  }
  if (status === "cancelled") return <Badge variant="danger">Cancelled</Badge>;
  return <Badge variant="neutral">Draft</Badge>;
}

export function EndingSoonBadge() {
  return (
    <Badge variant="danger">
      <Clock aria-hidden /> Ending soon
    </Badge>
  );
}

/** A buyer's standing on an auction: Winning, Outbid, Won (amber trophy) or Lost. */
export function BidStateBadge({ state }: { state: MyBid["state"] }) {
  switch (state) {
    case "winning":
      return <Badge variant="success">Winning</Badge>;
    case "outbid":
      return <Badge variant="danger">Outbid</Badge>;
    case "won":
      return (
        <Badge variant="warning">
          <Trophy aria-hidden /> Won
        </Badge>
      );
    default:
      return <Badge variant="neutral">Lost</Badge>;
  }
}
