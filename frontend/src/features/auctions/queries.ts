import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/auth-context";
import { api } from "@/lib/api";
import type { Paginated } from "@/features/lots/types";
import type { AuctionDetail, AuctionListItem, MyBid, PlaceBidResponse } from "./types";

export type AuctionFilters = {
  search: string;
  category: string;
  status: string;
  ordering: string;
  page: number;
};

export function useAuctionList(f: AuctionFilters) {
  const qs = new URLSearchParams();
  if (f.search) qs.set("search", f.search);
  if (f.category) qs.set("category", f.category);
  if (f.status) qs.set("status", f.status);
  if (f.ordering) qs.set("ordering", f.ordering);
  qs.set("page", String(f.page));
  return useQuery({
    queryKey: ["auctions", "list", f],
    queryFn: () => api<Paginated<AuctionListItem>>(`/api/auctions/?${qs}`, { auth: false }),
    refetchInterval: 15_000,
    placeholderData: keepPreviousData,
  });
}

/** Keyed by user so `is_winner` is re-fetched once the session is restored after a page reload. */
export const useAuctionDetail = (id: number | string) => {
  const { user, loading } = useAuth();
  return useQuery({
    queryKey: ["auctions", "public", String(id), user?.id ?? null],
    enabled: !loading,
    queryFn: () => api<AuctionDetail>(`/api/auctions/${id}/`),
  });
};

export const useMyBids = (page: number) =>
  useQuery({
    queryKey: ["my-bids", page],
    queryFn: () => api<Paginated<MyBid>>(`/api/me/bids/?page=${page}`),
    refetchInterval: 15_000,
  });

export const usePlaceBid = (id: number) =>
  useMutation({
    mutationFn: (amount: string) =>
      api<PlaceBidResponse>(`/api/auctions/${id}/bids/`, { method: "POST", body: { amount } }),
  });
