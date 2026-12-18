"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

import { Container } from "@/components/layout/page";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "./auth-context";
import type { Role } from "./types";

const ROLE_LABEL: Record<Role, string> = { seller: "sellers", buyer: "buyers" };

export function RequireAuth({ role, children }: { role?: Role; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const wrongRole = !!user && !!role && user.role !== role;

  useEffect(() => {
    if (loading) return;
    if (!user) {
      toast.info("Please log in to continue.");
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (wrongRole && role) {
      toast.error(`That page is only for ${ROLE_LABEL[role]}.`, {
        description: "We've taken you back to the home page.",
      });
      router.replace("/");
    }
  }, [loading, user, wrongRole, role, router, pathname]);

  if (loading || !user || wrongRole) {
    return (
      <Container className="space-y-4 py-10" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </Container>
    );
  }
  return <>{children}</>;
}
