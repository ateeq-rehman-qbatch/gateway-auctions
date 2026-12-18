"use client";

import { Page } from "@/components/layout/page";
import { RequireAuth } from "@/features/auth/require-auth";
import { SellerDashboard } from "@/features/sell/dashboard";

export default function SellDashboardPage() {
  return (
    <RequireAuth role="seller">
      <Page>
        <SellerDashboard />
      </Page>
    </RequireAuth>
  );
}
