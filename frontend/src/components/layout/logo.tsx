import { Gavel } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/** Wordmark in the heading font with a small gavel in a gradient rounded square. */
export function Logo({ className, onDark }: { className?: string; onDark?: boolean }) {
  return (
    <Link
      href="/"
      className={cn("flex items-center gap-2.5 rounded-lg font-heading text-xl font-extrabold tracking-tight whitespace-nowrap", onDark ? "text-white" : "text-foreground", className)}
    >
      <span className="grid size-8 place-items-center rounded-[10px] bg-gradient-brand text-primary-foreground shadow-sm">
        <Gavel className="size-4" aria-hidden />
      </span>
      Gateway<span className="sr-only"> Auctions</span>
    </Link>
  );
}
