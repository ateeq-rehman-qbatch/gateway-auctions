export type Category = "engine" | "body" | "electrical" | "wheels_tyres" | "interior" | "tools" | "other";
export type Condition = "new" | "used" | "refurbished";
export type AuctionStatus = "draft" | "scheduled" | "live" | "ended" | "cancelled";

export type LotImage = {
  id: number;
  position: number;
  original: string;
  web: string;
  thumb: string;
};

export type Lot = {
  id: number;
  lot_number: number;
  seller: number;
  vendor_name: string;
  title: string;
  description: string;
  category: Category;
  condition: Condition;
  part_number: string;
  vat_rate: 0 | 5 | 20;
  auction_status: AuctionStatus | null;
  auction_id: number | null;
  auction_outcome: "sold" | "unsold" | null;
  created_at: string;
  updated_at: string;
  images: LotImage[];
};

export type Paginated<T> = { count: number; next: string | null; previous: string | null; results: T[] };
