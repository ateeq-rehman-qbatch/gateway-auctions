"use client";

import { ChevronDown, LayoutDashboard, LogOut, Menu, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-context";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

const roleLinks = {
  seller: [
    { href: "/sell", label: "Dashboard" },
    { href: "/sell/lots", label: "My lots" },
    { href: "/sell/sales", label: "Sales" },
    { href: "/sell/new", label: "Sell an item" },
  ],
  buyer: [
    { href: "/my/bids", label: "My bids" },
    { href: "/my/invoices", label: "My invoices" },
  ],
};

function QuickSearch({ className, onDone }: { className?: string; onDone?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const term = q.trim();
        router.push(term ? `/auctions?search=${encodeURIComponent(term)}` : "/auctions");
        onDone?.();
      }}
    >
      <Input
        type="search"
        aria-label="Quick search"
        placeholder="Search parts…"
        leading={<Search />}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="h-10 bg-muted/60"
      />
    </form>
  );
}

export function Navbar() {
  const { user, loading, logout } = useAuth();
  const links = [{ href: "/auctions", label: "Auctions" }, ...(user ? roleLinks[user.role] : [])];
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-200 ease-out",
        scrolled ? "border-border bg-background/85 shadow-sm" : "border-transparent bg-background/70",
      )}
    >
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:gap-8 lg:px-8">
        <Logo />

        <div className="ml-2 hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <NavLink key={l.href} href={l.href}>
              {l.label}
            </NavLink>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <QuickSearch className="mr-1 hidden w-56 xl:block" />
          <ThemeToggle />
          {loading ? (
            <Skeleton className="h-11 w-24 rounded-full" />
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    aria-label="Account menu"
                    className="flex h-11 items-center gap-2 rounded-full border border-border bg-card py-1 pr-2.5 pl-1 shadow-sm transition-colors duration-150 hover:border-input hover:bg-muted"
                  />
                }
              >
                <Avatar name={user.full_name} />
                <span className="hidden max-w-28 truncate text-sm font-medium sm:inline">{user.full_name}</span>
                <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <div className="flex items-center gap-3 px-2.5 py-2">
                  <Avatar name={user.full_name} size="lg" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{user.full_name}</div>
                    <div className="truncate text-xs text-muted-foreground">{user.email}</div>
                    <div className="text-xs font-medium text-primary-strong capitalize">{user.role}</div>
                  </div>
                </div>
                <DropdownMenuSeparator />
                {(user ? roleLinks[user.role] : []).map((l) => (
                  <DropdownMenuItem key={l.href} render={<Link href={l.href} />}>
                    <LayoutDashboard aria-hidden /> {l.label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout}>
                  <LogOut aria-hidden /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button variant="ghost" nativeButton={false} render={<Link href="/login" />}>
                Log in
              </Button>
              <Button nativeButton={false} render={<Link href="/register" />}>
                Sign up
              </Button>
            </div>
          )}

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger render={<Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" />}>
              <Menu aria-hidden />
            </SheetTrigger>
            <SheetContent side="right" title="Menu" className="gap-2 p-5">
              <QuickSearch onDone={() => setMenuOpen(false)} />
              <ul className="mt-3 space-y-1">
                {links.map((l) => (
                  <li key={l.href}>
                    <SheetClose
                      render={<Link href={l.href} />}
                      className={cn(
                        "flex h-12 items-center rounded-lg px-3 text-base font-medium transition-colors duration-150 hover:bg-muted",
                        isActive(pathname, l.href) && "bg-accent text-accent-foreground",
                      )}
                    >
                      {l.label}
                    </SheetClose>
                  </li>
                ))}
              </ul>
              {!loading && !user && (
                <div className="mt-auto grid gap-2 pt-6">
                  <Button variant="secondary" nativeButton={false} render={<Link href="/login" />}>
                    Log in
                  </Button>
                  <Button nativeButton={false} render={<Link href="/register" />}>
                    Sign up
                  </Button>
                </div>
              )}
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}

function isActive(pathname: string, href: string) {
  return href === "/sell" ? pathname === "/sell" : pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const active = isActive(usePathname(), href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-16 items-center px-3 text-sm font-medium transition-colors duration-150 after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:origin-center after:scale-x-0 after:rounded-full after:bg-primary after:transition-transform after:duration-200 hover:text-foreground hover:after:scale-x-100",
        active ? "text-foreground after:scale-x-100" : "text-muted-foreground",
      )}
    >
      {children}
    </Link>
  );
}
