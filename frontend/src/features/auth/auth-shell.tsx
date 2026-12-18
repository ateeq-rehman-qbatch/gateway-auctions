import { Gavel, ShieldCheck, Zap } from "lucide-react";

import { Container } from "@/components/layout/page";

const POINTS = [
  { icon: Zap, text: "Live bidding with real-time price updates" },
  { icon: ShieldCheck, text: "Every bid is secure, recorded and binding" },
  { icon: Gavel, text: "VAT invoices issued the moment you win" },
];

/** Two-column auth layout: brand panel on the left (desktop only), form card on the right. */
export function AuthShell({ children, headline }: { children: React.ReactNode; headline: string }) {
  return (
    <Container className="py-6 lg:py-12">
      <div className="grid overflow-hidden rounded-3xl border border-border bg-card shadow-md lg:min-h-[640px] lg:grid-cols-2">
        <aside className="relative hidden overflow-hidden bg-gradient-brand p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
          <Illustration />
          <div className="relative space-y-4">
            <h2 className="max-w-sm text-4xl font-extrabold">{headline}</h2>
            <p className="max-w-sm text-white/85">Join trade buyers and sellers bidding on engines, bodywork, electrics and tools every day.</p>
          </div>
          <ul className="relative space-y-3 text-sm">
            {POINTS.map((p) => (
              <li key={p.text} className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-white/15">
                  <p.icon className="size-4" aria-hidden />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        </aside>
        <div className="flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
    </Container>
  );
}

/** Simple SVG shapes: overlapping lot cards, a price tag and a gavel disc. */
function Illustration() {
  return (
    <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -top-8 -right-16 w-[26rem] opacity-90">
      <circle cx="290" cy="130" r="120" className="fill-white/10" />
      <circle cx="120" cy="300" r="70" className="fill-white/10" />
      <g transform="rotate(-8 200 200)">
        <rect x="90" y="120" width="190" height="130" rx="18" className="fill-white/20" />
        <rect x="120" y="100" width="190" height="130" rx="18" className="fill-white/90" />
        <rect x="136" y="116" width="70" height="52" rx="10" className="fill-brand-300" />
        <rect x="216" y="120" width="76" height="8" rx="4" className="fill-brand-600" />
        <rect x="216" y="138" width="56" height="8" rx="4" className="fill-brand-300" />
        <rect x="136" y="182" width="90" height="16" rx="8" className="fill-bid" />
        <rect x="240" y="182" width="52" height="16" rx="8" className="fill-brand-100" />
      </g>
      <circle cx="318" cy="268" r="34" className="fill-bid" />
      <path d="M303 276l22-22m-6-6l12 12m-22-2l12 12" className="stroke-bid-foreground" strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}
