"use client";

import { FileText } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { EmptyState, ErrorState } from "@/components/shared/states";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime, formatGBP } from "@/features/auctions/format";
import { useInvoices } from "./api";
import { DownloadPdfButton } from "./download-button";

type Props = {
  noun: string; // "invoices" | "sales"
  emptyTitle: string;
  emptyHint?: React.ReactNode;
  mode: "buyer" | "seller";
};

/** Shared list for /my/invoices (buyer) and /sell/sales (seller). */
export function InvoiceTable({ noun, emptyTitle, emptyHint, mode }: Props) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useInvoices(page);

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
      </div>
    );
  }
  if (isError || !data) return <ErrorState message={`We couldn't load your ${noun}.`} onRetry={() => refetch()} />;
  if (data.results.length === 0) {
    return (
      <EmptyState icon={<FileText aria-hidden />} title={emptyTitle}>
        {emptyHint}
      </EmptyState>
    );
  }

  const seller = mode === "seller";
  return (
    <div className="space-y-6">
      <Table>
        <THead>
          <TR className="hover:bg-muted">
            <TH>Invoice</TH>
            <TH>Lot</TH>
            <TH>Date</TH>
            <TH align="right">{seller ? "Final price" : "Total"}</TH>
            <TH align="right"><span className="sr-only">Actions</span></TH>
          </TR>
        </THead>
        <TBody>
          {data.results.map((inv) => (
            <TR key={inv.id}>
              <TD label="Invoice" className="num text-xs font-medium">{inv.number}</TD>
              <TD label="Lot">
                <Link href={`/auctions/${inv.auction_id}`} className="font-semibold hover:text-primary-strong hover:underline">
                  Lot {inv.lot_number}: {inv.lot_title}
                </Link>
                {seller && <div className="text-xs text-muted-foreground">Buyer: {inv.buyer_name}</div>}
              </TD>
              <TD label="Date" className="whitespace-nowrap text-muted-foreground">{formatDateTime(inv.issued_at)}</TD>
              <TD label={seller ? "Final price" : "Total"} numeric className="font-semibold">
                {formatGBP(seller ? inv.hammer_price : inv.total)}
              </TD>
              <TD className="md:text-right max-sm:justify-end">
                <DownloadPdfButton invoice={inv} size="sm" label={seller ? "Invoice PDF" : "Download PDF"} />
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
      <Pagination page={page} hasPrev={!!data.previous} hasNext={!!data.next} onPageChange={setPage} />
    </div>
  );
}
