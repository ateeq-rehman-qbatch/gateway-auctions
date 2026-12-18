"use client";

import { Trash2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";

import { Container, PageHeader } from "@/components/layout/page";
import { ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireAuth } from "@/features/auth/require-auth";
import { useAuth } from "@/features/auth/auth-context";
import { useDeleteLot, useLot } from "@/features/lots/api";
import { LotForm } from "@/features/lots/lot-form";
import { ApiError } from "@/lib/api";

function EditLot() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { data: lot, isLoading, error } = useLot(id);
  const del = useDeleteLot();

  if (isLoading) return <Container className="py-10"><Skeleton className="h-96 rounded-2xl" /></Container>;
  if (error || !lot || lot.seller !== user?.id) {
    return (
      <Container className="py-10">
        <ErrorState message="We couldn't find that lot among your lots." />
      </Container>
    );
  }

  const locked = lot.auction_status === "live" || lot.auction_status === "ended";

  async function onDelete() {
    if (!window.confirm("Delete this lot and its photos? This cannot be undone.")) return;
    try {
      await del.mutateAsync(lot!.id);
      toast.success("Lot deleted.");
      router.push("/sell/lots");
    } catch (e) {
      toast.error(e instanceof ApiError && e.detail ? e.detail : "Could not delete the lot.");
    }
  }

  return (
    <Container className="pt-8 lg:pt-12">
      <PageHeader
        className="mb-8"
        breadcrumbs={[{ label: "My lots", href: "/sell/lots" }, { label: `Lot ${lot.lot_number}` }]}
        title={`Edit lot ${lot.lot_number}`}
        description={lot.title}
        actions={
          <Button variant="secondary" leftIcon={<Trash2 />} onClick={onDelete} disabled={locked} loading={del.isPending}>
            Delete
          </Button>
        }
      />
      <LotForm lot={lot} />
    </Container>
  );
}

export default function EditLotPage() {
  return (
    <RequireAuth role="seller">
      <EditLot />
    </RequireAuth>
  );
}
