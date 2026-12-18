import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api";
import type { Lot, Paginated } from "./types";

export const lotKeys = {
  mine: (page: number) => ["lots", "mine", page] as const,
  detail: (id: number | string) => ["lots", "detail", String(id)] as const,
};

export const useMyLots = (page: number) =>
  useQuery({
    queryKey: lotKeys.mine(page),
    queryFn: () => api<Paginated<Lot>>(`/api/lots/?mine=true&page=${page}`),
  });

export const useLot = (id: number | string) =>
  useQuery({ queryKey: lotKeys.detail(id), queryFn: () => api<Lot>(`/api/lots/${id}/`) });

export function useSaveLot(id?: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: FormData) =>
      id
        ? api<Lot>(`/api/lots/${id}/`, { method: "PATCH", body })
        : api<Lot>("/api/lots/", { method: "POST", body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lots"] }),
  });
}

export function useDeleteLot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<null>(`/api/lots/${id}/`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["lots"] }),
  });
}
