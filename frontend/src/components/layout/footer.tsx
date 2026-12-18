import Link from "next/link";

import { Logo } from "./logo";

const COLUMNS = [
  {
    title: "Marketplace",
    links: [
      { href: "/auctions", label: "Browse auctions" },
      { href: "/auctions?status=live", label: "Live now" },
      { href: "/auctions?status=scheduled", label: "Coming up" },
    ],
  },
  {
    title: "Selling",
    links: [
      { href: "/register", label: "Start selling" },
      { href: "/sell", label: "Seller dashboard" },
      { href: "/sell/sales", label: "Sales" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Log in" },
      { href: "/register", label: "Create an account" },
      { href: "/my/invoices", label: "My invoices" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-auto bg-footer text-footer-foreground">
      <div aria-hidden className="h-px bg-gradient-brand" />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)] lg:px-8">
        <div className="space-y-3">
          <Logo onDark />
          <p className="max-w-xs text-sm leading-6 opacity-80">
            Live online auctions for spare parts. Secure bidding, real-time updates and instant VAT invoices.
          </p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="font-heading text-sm font-semibold text-white">{c.title}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {c.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="inline-flex min-h-8 items-center rounded-sm opacity-80 transition-opacity duration-150 hover:text-white hover:opacity-100">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs opacity-80 sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Gateway Auctions. All prices in GBP.</span>
          <span>Bids are binding. VAT invoices are issued to winners automatically.</span>
        </div>
      </div>
    </footer>
  );
}
