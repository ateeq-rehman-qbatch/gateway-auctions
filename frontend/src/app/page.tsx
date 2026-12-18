import { ArrowRight, FileText, Gavel, Search, ShieldCheck, Trophy, Zap } from "lucide-react";
import Link from "next/link";

import { Container } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { HeroCard } from "@/features/home/hero-card";
import { LiveNow } from "@/features/home/live-now";

const STEPS = [
  { icon: Search, title: "Find a part", text: "Browse live auctions by category, or search by title or part number." },
  { icon: Gavel, title: "Place your bid", text: "Bid in real time. Late bids extend the clock, so nobody gets sniped." },
  { icon: Trophy, title: "Win and pay", text: "Winners get a VAT invoice as a PDF straight away, with seven days to pay." },
];

const TRUST = [
  { icon: ShieldCheck, label: "Secure bidding" },
  { icon: Zap, label: "Live updates" },
  { icon: FileText, label: "Instant invoices" },
];

export default function Home() {
  return (
    <>
      <section aria-labelledby="hero-h" className="relative overflow-hidden bg-gradient-mesh">
        <Container className="grid items-center gap-12 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
          <div>
            <h1 id="hero-h" className="text-5xl font-extrabold sm:text-6xl">
              Buy and sell spare parts
              <br />
              <span className="text-gradient-brand">at auction</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground sm:text-xl">
              Engines, bodywork, electrics and tools from trade sellers. Real-time bidding, clear fees, instant invoices.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" rightIcon={<ArrowRight />} nativeButton={false} render={<Link href="/auctions" />}>
                Browse auctions
              </Button>
              <Button size="lg" variant="secondary" nativeButton={false} render={<Link href="/register" />}>
                Start selling
              </Button>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm font-medium">
              {TRUST.map((t) => (
                <li key={t.label} className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-full bg-primary-soft text-primary-strong">
                    <t.icon className="size-4" aria-hidden />
                  </span>
                  {t.label}
                </li>
              ))}
            </ul>
          </div>
          <HeroCard />
        </Container>
      </section>

      <Container className="section-y">
        <LiveNow />
      </Container>

      <section aria-labelledby="how-h" className="border-y border-border bg-card">
        <Container className="section-y space-y-10">
          <div className="max-w-xl space-y-2">
            <h2 id="how-h" className="text-3xl font-bold sm:text-4xl">How it works</h2>
            <p className="text-muted-foreground">From search to invoice in three simple steps.</p>
          </div>
          <ol className="grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative rounded-2xl border border-border bg-background p-6 shadow-sm">
                <span className="grid size-12 place-items-center rounded-full bg-gradient-brand font-heading text-lg font-bold text-primary-foreground shadow-md">
                  {i + 1}
                </span>
                <div className="mt-5 flex items-center gap-2">
                  <s.icon className="size-5 text-primary-strong" aria-hidden />
                  <h3 className="text-xl font-semibold">{s.title}</h3>
                </div>
                <p className="mt-2 text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <Container className="section-y">
        <section aria-labelledby="cta-h" className="relative overflow-hidden rounded-3xl bg-gradient-brand px-6 py-14 text-center text-primary-foreground shadow-lg sm:px-12 sm:py-16">
          <div aria-hidden className="absolute -top-20 -left-20 size-64 rounded-full bg-white/10" />
          <div aria-hidden className="absolute -right-16 -bottom-24 size-72 rounded-full bg-white/10" />
          <div className="relative mx-auto max-w-2xl space-y-4">
            <h2 id="cta-h" className="text-3xl font-bold sm:text-4xl">Got parts to move? List your first lot today.</h2>
            <p className="text-lg text-white/85">Set a start price, an optional reserve and a closing time. We handle bidding, invoicing and VAT.</p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
              <Button size="lg" variant="secondary" className="border-transparent" nativeButton={false} render={<Link href="/register" />}>
                Start selling
              </Button>
              <Button size="lg" variant="ghost" className="text-white hover:bg-white/15" nativeButton={false} render={<Link href="/auctions" />}>
                Browse auctions
              </Button>
            </div>
          </div>
        </section>
      </Container>
    </>
  );
}
