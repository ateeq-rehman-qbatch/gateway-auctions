"use client";

import { Gavel, Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Container } from "@/components/layout/page";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { AuctionCard, AuctionCardSkeleton } from "@/features/auctions/auction-card";
import { useAuctionList } from "@/features/auctions/queries";
import { CATEGORIES } from "@/features/lots/constants";

const STATUSES = [
  { value: "all", label: "All statuses" },
  { value: "live", label: "Live" },
  { value: "scheduled", label: "Scheduled" },
  { value: "ended", label: "Ended" },
];
const SORTS = [
  { value: "ending_soon", label: "Ending soon" },
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];

const fromUrl = (key: string) => (typeof window === "undefined" ? "" : (new URLSearchParams(window.location.search).get(key) ?? ""));

export default function AuctionsPage() {
  const [searchInput, setSearchInput] = useState(() => fromUrl("search"));
  const [search, setSearch] = useState(() => fromUrl("search").trim());
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState(() => fromUrl("status"));
  const [ordering, setOrdering] = useState("ending_soon");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, isLoading, isError, refetch, dataUpdatedAt, isPlaceholderData } = useAuctionList({
    search, category, status, ordering, page,
  });

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  return (
    <Container className="space-y-6 py-8 lg:py-12">
      <header className="space-y-1.5">
        <h1 className="text-3xl font-bold sm:text-4xl">Auctions</h1>
        <p className="text-muted-foreground">Live and upcoming lots. Prices refresh automatically.</p>
      </header>

      <div
        role="search"
        className="top-[4.5rem] z-30 grid gap-3 rounded-2xl border border-border bg-card/90 p-3 shadow-md backdrop-blur-md md:sticky md:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)_auto]"
      >
        <Input
          type="search"
          aria-label="Search auctions"
          placeholder="Search title or part number"
          leading={<Search />}
          trailing={
            searchInput && (
              <button type="button" aria-label="Clear search" onClick={() => setSearchInput("")} className="-mr-2 grid size-9 place-items-center rounded-lg hover:bg-muted hover:text-foreground">
                <X className="size-4" aria-hidden />
              </button>
            )
          }
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="md:col-span-2 lg:col-span-1"
        />
        <Combobox
          aria-label="Category"
          placeholder="All categories"
          value={category}
          onValueChange={reset(setCategory)}
          options={CATEGORIES}
        />
        <Select
          aria-label="Status"
          value={status || "all"}
          onValueChange={(v) => reset(setStatus)(v === "all" ? "" : v)}
          options={STATUSES}
        />
        <Select aria-label="Sort by" value={ordering} onValueChange={reset(setOrdering)} options={SORTS} />
        <div className="flex h-11 items-center px-1">
          <Switch label="Live only" checked={status === "live"} onChange={(e) => reset(setStatus)(e.target.checked ? "live" : "")} />
        </div>
      </div>

      {data && !isError && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          <span className="num font-semibold text-foreground">{data.count}</span> auction{data.count === 1 ? "" : "s"} found
        </p>
      )}

      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <AuctionCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message="We couldn't load auctions." onRetry={() => refetch()} />
      ) : data!.results.length === 0 ? (
        <EmptyState icon={<Gavel aria-hidden />} title="No auctions found">
          <p>Nothing matches those filters. Try a different search, or clear a filter to see more lots.</p>
        </EmptyState>
      ) : (
        <>
          <h2 className="sr-only">Results</h2>
          <div className={`grid gap-6 transition-opacity duration-200 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${isPlaceholderData ? "opacity-60" : ""}`}>
            {data!.results.map((a) => (
              <AuctionCard key={a.id} auction={a} fetchedAt={dataUpdatedAt} />
            ))}
          </div>
          <Pagination page={page} hasPrev={!!data!.previous} hasNext={!!data!.next} onPageChange={setPage} />
        </>
      )}
    </Container>
  );
}
