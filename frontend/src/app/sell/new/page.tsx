"use client";

import { Container, PageHeader } from "@/components/layout/page";
import { RequireAuth } from "@/features/auth/require-auth";
import { LotForm } from "@/features/lots/lot-form";

export default function NewLotPage() {
  return (
    <RequireAuth role="seller">
      <Container className="pt-8 lg:pt-12">
        <PageHeader
          className="mb-8"
          breadcrumbs={[{ label: "Dashboard", href: "/sell" }, { label: "Sell an item" }]}
          title="Sell an item"
          description="Fill in the details and add photos. You will set up the auction next."
        />
        <LotForm />
      </Container>
    </RequireAuth>
  );
}
