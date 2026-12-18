"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { InvoiceTable } from "@/features/invoices/invoice-table";

export default function MyInvoicesPage() {
  return (
    <div className="space-y-6">
      <h2 className="sr-only">My invoices</h2>
      <InvoiceTable
        mode="buyer"
        noun="invoices"
        emptyTitle="No invoices yet"
        emptyHint={
          <>
            <p>Invoices appear here when you win an auction.</p>
            <Button nativeButton={false} render={<Link href="/auctions" />}>Browse auctions</Button>
          </>
        }
      />
    </div>
  );
}
