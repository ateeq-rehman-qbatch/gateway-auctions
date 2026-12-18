"use client";

import Link from "next/link";

import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { RequireAuth } from "@/features/auth/require-auth";
import { InvoiceTable } from "@/features/invoices/invoice-table";

export default function SalesPage() {
  return (
    <RequireAuth role="seller">
      <Page>
        <PageHeader title="My sales" description="Invoices for lots that sold." breadcrumbs={[{ label: "Dashboard", href: "/sell" }, { label: "Sales" }]} />
        <InvoiceTable
          mode="seller"
          noun="sales"
          emptyTitle="No sold lots yet"
          emptyHint={
            <>
              <p>Lots appear here once their auction ends with a winning bid.</p>
              <Button nativeButton={false} render={<Link href="/sell/lots" />}>My lots</Button>
            </>
          }
        />
      </Page>
    </RequireAuth>
  );
}
