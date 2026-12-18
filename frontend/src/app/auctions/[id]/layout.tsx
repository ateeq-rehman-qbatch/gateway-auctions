import type { Metadata } from "next";

const API = process.env.INTERNAL_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "";

type Preview = {
  status: string;
  current_price: string | null;
  starting_price: string;
  lot: { title: string; lot_number: number; description?: string; images?: { web: string }[]; cover_thumb?: string | null };
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const res = await fetch(`${API}/api/auctions/${id}/`, { next: { revalidate: 30 } });
    if (!res.ok) throw new Error(String(res.status));
    const a: Preview = await res.json();
    const price = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(Number(a.current_price ?? a.starting_price));
    const title = `Lot ${a.lot.lot_number}: ${a.lot.title}`;
    const description = `${a.current_price ? "Current bid" : "Starting at"} ${price}. ${(a.lot.description ?? "").slice(0, 140)}`.trim();
    const image = a.lot.images?.[0]?.web ?? a.lot.cover_thumb ?? undefined;
    return {
      title,
      description,
      openGraph: { type: "website", title, description, ...(image ? { images: [{ url: image }] } : {}) },
      twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image ? { images: [image] } : {}) },
    };
  } catch {
    return { title: "Auction" };
  }
}

export default function AuctionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
