import type { AuctionStatus, Category, Condition } from "./types";

export const CATEGORIES: { value: Category; label: string }[] = [
  { value: "engine", label: "Engine" },
  { value: "body", label: "Body" },
  { value: "electrical", label: "Electrical" },
  { value: "wheels_tyres", label: "Wheels & tyres" },
  { value: "interior", label: "Interior" },
  { value: "tools", label: "Tools" },
  { value: "other", label: "Other" },
];

export const CONDITIONS: { value: Condition; label: string }[] = [
  { value: "new", label: "New" },
  { value: "used", label: "Used" },
  { value: "refurbished", label: "Refurbished" },
];

export const VAT_RATES = [
  { value: 20, label: "20% (standard)" },
  { value: 5, label: "5% (reduced)" },
  { value: 0, label: "0% (zero-rated)" },
] as const;

export type BadgeVariant = "neutral" | "primary" | "warning" | "success" | "outline" | "danger" | "info";

/** Colour-coded badge for a lot's auction state (Draft, Scheduled, Live, Sold, Unsold...). */
export function auctionBadge(
  status: AuctionStatus | null,
  outcome?: "sold" | "unsold" | null,
): { label: string; variant: BadgeVariant } {
  if (status === "ended") {
    return outcome === "sold"
      ? { label: "Sold", variant: "primary" }
      : { label: "Unsold", variant: "neutral" };
  }
  switch (status) {
    case "draft":
      return { label: "Draft", variant: "neutral" };
    case "scheduled":
      return { label: "Scheduled", variant: "info" };
    case "live":
      return { label: "Live", variant: "success" };
    case "cancelled":
      return { label: "Cancelled", variant: "danger" };
    default:
      return { label: "No auction", variant: "outline" };
  }
}

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
