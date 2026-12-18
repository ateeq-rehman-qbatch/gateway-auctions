import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const avatarVariants = cva(
  "inline-grid shrink-0 place-items-center rounded-full bg-gradient-brand font-heading font-semibold text-primary-foreground select-none",
  {
    variants: { size: { sm: "size-7 text-[11px]", md: "size-9 text-xs", lg: "size-11 text-sm" } },
    defaultVariants: { size: "md" },
  },
)

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  return ((parts[0][0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "")).toUpperCase()
}

/** Initials on the brand gradient. */
function Avatar({ name, size, className }: { name: string } & VariantProps<typeof avatarVariants> & { className?: string }) {
  return (
    <span className={cn(avatarVariants({ size }), className)} aria-hidden>
      {initials(name)}
    </span>
  )
}

export { Avatar }
