"use client";

import { usePathname } from "next/navigation";

import { Page, PageHeader } from "@/components/layout/page";
import { TabLinks } from "@/components/ui/tabs";
import { RequireAuth } from "@/features/auth/require-auth";

const TABS = [
  { href: "/my/bids", label: "My bids" },
  { href: "/my/invoices", label: "My invoices" },
];

export default function BuyerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <RequireAuth role="buyer">
      <Page className="space-y-6 lg:space-y-8">
        <PageHeader title="My account" description="Track your bids and download invoices for lots you've won." />
        <TabLinks label="Buyer area" items={TABS} activeHref={pathname} />
        {children}
      </Page>
    </RequireAuth>
  );
}
