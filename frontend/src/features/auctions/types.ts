import type { Lot } from "@/features/lots/types";

export type AuctionStatus = "draft" | "scheduled" | "live" | "ended" | "cancelled";
export type Outcome = "sold" | "unsold" | null;

export type LotSummary = {
  id: number;
  lot_number: number;
  title: string;
  category: string;
  condition: string;
  vendor_name: string;
  cover_thumb: string | null;
};

export type AuctionListItem = {
  id: number;
  status: AuctionStatus;
  outcome: Outcome;
  lot: LotSummary;
  starting_price: string;
  current_price: string | null;
  bid_count: number;
  start_time: string;
  end_time: string;
  time_remaining: number | null;
  time_until_start: number | null;
  reserve_met: boolean;
};

export type BidItem = { id: number; amount: string; bidder: string; created_at: string };

export type AuctionDetail = Omit<AuctionListItem, "lot"> & {
  lot: Lot;
  bid_increment: string;
  min_next_bid: string;
  extended_count: number;
  seller: { company_name: string };
  bids: BidItem[];
  is_winner: boolean;
};

export type MyBid = AuctionListItem & {
  my_highest_bid: string;
  my_bid_count: number;
  last_bid_at: string;
  state: "winning" | "outbid" | "won" | "lost";
};

/** Live fields kept fresh by the WebSocket. */
export type LiveState = {
  status: AuctionStatus;
  outcome: Outcome;
  current_price: string | null;
  min_next_bid: string;
  bid_count: number;
  end_time: string;
  reserve_met: boolean;
  extended_count: number;
  bids: BidItem[];
  you_are_highest: boolean;
  final_price?: string | null;
  winner?: string | null;
  won?: boolean;
  lastExtendedAt?: number | null;
};

export type PlaceBidResponse = {
  bid: BidItem;
  auction: Omit<LiveState, "bids" | "won"> & { id: number; bids: BidItem[]; server_time: string };
};
