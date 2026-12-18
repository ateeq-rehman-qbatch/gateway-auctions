import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api";
import type { AuctionStatus } from "@/features/lots/types";

export type OwnerAuction = {
  id: number;
  status: AuctionStatus;
  outcome: "sold" | "unsold" | null;
  starting_price: string;
  bid_increment: string;
  reserve_price: string | null;
  start_time: string;
  end_time: string;
  current_price: string | null;
  bid_count: number;
};

export type AuctionPayload = {
  starting_price: string;
  bid_increment: string;
  reserve_price: string | null;
  start_time?: string;
  end_time: string;
  publish: boolean;
};

export const useOwnerAuction = (id: number | null | undefined) =>
  useQuery({
    queryKey: ["auctions", "detail", id],
    queryFn: () => api<OwnerAuction>(`/api/auctions/${id}/`),
    enabled: !!id,
  });

export function useSaveAuction(lotId: number, auctionId?: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AuctionPayload) =>
      auctionId
        ? api<OwnerAuction>(`/api/auctions/${auctionId}/`, { method: "PATCH", body })
        : api<OwnerAuction>(`/api/auctions/lots/${lotId}/auction/`, { method: "POST", body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lots"] });
      qc.invalidateQueries({ queryKey: ["auctions"] });
    },
  });
}

export function useCancelAuction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<OwnerAuction>(`/api/auctions/${id}/cancel/`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lots"] });
      qc.invalidateQueries({ queryKey: ["auctions"] });
    },
  });
}
