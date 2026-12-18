"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { downloadInvoicePdf } from "./api";
import type { Invoice } from "./types";

export function DownloadPdfButton({
  invoice,
  label = "Download PDF",
  variant = "secondary",
  size,
}: {
  invoice: Pick<Invoice, "id" | "number" | "pdf_ready">;
  label?: string;
  variant?: "secondary" | "primary" | "ghost";
  size?: "sm" | "md";
}) {
  const [busy, setBusy] = useState(false);

  async function onClick() {
    setBusy(true);
    try {
      await downloadInvoicePdf(invoice);
    } catch (e) {
      const msg =
        e instanceof ApiError && e.status === 404
          ? "The PDF isn't ready yet. Please try again in a moment."
          : e instanceof ApiError && e.status === 403
            ? "You don't have access to this invoice."
            : "Couldn't download the invoice. Please try again.";
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      onClick={onClick}
      loading={busy}
      disabled={!invoice.pdf_ready}
      leftIcon={<Download aria-hidden />}
      aria-label={`${label} ${invoice.number}`}
    >
      {invoice.pdf_ready ? label : "Preparing..."}
    </Button>
  );
}
