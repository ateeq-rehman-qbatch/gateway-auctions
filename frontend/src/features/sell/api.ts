import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";
import type { AuctionStatus } from "@/features/lots/types";

export type SellerRow = {
  lot_id: number;
  lot_number: number;
  title: string;
  cover_thumb: string | null;
  auction_id: number | null;
  status: AuctionStatus | null;
  outcome: "sold" | "unsold" | null;
  starting_price: string | null;
  current_price: string | null;
  bid_count: number;
  end_time: string | null;
  time_remaining: number | null;
};

export type SellerSummary = {
  counts: { draft: number; scheduled: number; live: number; sold: number };
  lots: SellerRow[];
};

export const useSellerSummary = () =>
  useQuery({
    queryKey: ["lots", "seller-summary"], // "lots" prefix: cancelling an auction invalidates it
    queryFn: () => api<SellerSummary>("/api/sellers/me/summary/"),
    refetchInterval: 15_000,
  });
