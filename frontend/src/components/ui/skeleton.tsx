import { cn } from "@/lib/utils"

/** Shimmering placeholder. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" aria-hidden className={cn("skeleton animate-shimmer rounded-lg", className)} {...props} />
}

export { Skeleton }
