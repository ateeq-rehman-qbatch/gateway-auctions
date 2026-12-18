"use client";

import { XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { useCancelAuction } from "./api";

export function CancelAuctionButton({ auctionId }: { auctionId: number }) {
  const [open, setOpen] = useState(false);
  const cancel = useCancelAuction();

  async function onConfirm() {
    try {
      await cancel.mutateAsync(auctionId);
      toast.success("Auction cancelled.");
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof ApiError && e.detail ? e.detail : "Could not cancel the auction.");
      setOpen(false);
    }
  }

  return (
    <>
      <Button variant="ghost" size="sm" leftIcon={<XCircle aria-hidden />} onClick={() => setOpen(true)}>
        Cancel
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Cancel this auction?"
        description="This only works if nobody has bid yet. The lot goes back to your list."
        confirmLabel="Cancel auction"
        pending={cancel.isPending}
        onConfirm={onConfirm}
      />
    </>
  );
}
