"use client";

import { PackageOpen, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Page, PageHeader } from "@/components/layout/page";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireAuth } from "@/features/auth/require-auth";
import { useMyLots } from "@/features/lots/api";
import { LotCard } from "@/features/lots/lot-card";

function MyLots() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useMyLots(page);

  return (
    <Page>
      <PageHeader
        title="My lots"
        description="Every item you have listed, with its auction status."
        breadcrumbs={[{ label: "Dashboard", href: "/sell" }, { label: "My lots" }]}
        actions={
          <Button leftIcon={<Plus />} nativeButton={false} render={<Link href="/sell/new" />}>
            New lot
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message="We couldn't load your lots." onRetry={() => refetch()} />
      ) : data!.results.length === 0 ? (
        <EmptyState icon={<PackageOpen aria-hidden />} title="No lots yet">
          <p>Create your first lot to start selling.</p>
          <Button leftIcon={<Plus />} nativeButton={false} render={<Link href="/sell/new" />}>
            New lot
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data!.results.map((lot) => (
              <LotCard key={lot.id} lot={lot} />
            ))}
          </div>
          <Pagination page={page} hasPrev={!!data!.previous} hasNext={!!data!.next} onPageChange={setPage} />
        </>
      )}
    </Page>
  );
}

export default function MyLotsPage() {
  return (
    <RequireAuth role="seller">
      <MyLots />
    </RequireAuth>
  );
}
