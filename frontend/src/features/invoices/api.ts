import { useQuery } from "@tanstack/react-query";

import { api, apiBlob } from "@/lib/api";
import type { Paginated } from "@/features/lots/types";
import type { Invoice } from "./types";

export const useInvoices = (page: number) =>
  useQuery({
    queryKey: ["invoices", "list", page],
    queryFn: () => api<Paginated<Invoice>>(`/api/invoices/?page=${page}`),
  });

/** Poll every 3s until the invoice exists and its PDF has been rendered. */
export const POLL_MS = 3000;
export const useInvoiceForAuction = (auctionId: number, enabled: boolean) =>
  useQuery({
    queryKey: ["invoices", "auction", auctionId],
    enabled,
    queryFn: async () => (await api<Paginated<Invoice>>(`/api/invoices/?auction=${auctionId}`)).results[0] ?? null,
    refetchIntervalInBackground: true, // keep polling if the user switches tabs while we render
    refetchInterval: (q) => (q.state.data?.pdf_ready ? false : POLL_MS),
  });

/** Fetch the PDF with the auth header, then hand the blob to the browser as a download. */
export async function downloadInvoicePdf(invoice: Pick<Invoice, "id" | "number">) {
  const { blob, filename } = await apiBlob(`/api/invoices/${invoice.id}/download/`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename ?? `${invoice.number}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
