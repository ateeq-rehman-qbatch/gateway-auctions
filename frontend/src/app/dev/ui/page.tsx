"use client";

import { Download, Gavel, Mail, Search, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { Container } from "@/components/layout/page";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { Pagination } from "@/components/ui/pagination";
import { Radio, RadioCard } from "@/components/ui/radio";
import { Select } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip } from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Countdown } from "@/features/auctions/countdown";
import { BidStateBadge, EndingSoonBadge, StatusBadge } from "@/features/auctions/status-badge";
import { PhotoPicker, type PhotoItem } from "@/features/lots/photo-picker";
import { CATEGORIES } from "@/features/lots/constants";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

/** One section is rendered twice, once forced light and once forced dark, side by side. */
function Both({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Pane>{children}</Pane>
      <Pane dark>{children}</Pane>
    </div>
  );
}
function Pane({ dark, children }: { dark?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn(dark && "dark", "rounded-2xl border border-border bg-background p-5 text-foreground")}>
      <p className="mb-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{dark ? "Dark" : "Light"}</p>
      <div className="space-y-4">{children}</div>
    </div>
  );
}
function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} className="text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

const SELECT_OPTS = [
  { value: "a", label: "Ending soon" },
  { value: "b", label: "Newest" },
  { value: "c", label: "Price: low to high" },
];

function Demo() {
  const p = useId();
  const [sel, setSel] = useState("a");
  const [cat, setCat] = useState("");
  const [when, setWhen] = useState("");
  const [money, setMoney] = useState("5");
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const soon = new Date(Date.now() + 90_000).toISOString();
  const later = new Date(Date.now() + 3 * 86_400_000 + 7_000_000).toISOString();
  const now = () => Date.now();

  return (
    <div className="space-y-8">
      <div>
        <h3 className="mb-2 text-sm font-semibold">Buttons</h3>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="accent" leftIcon={<Gavel />}>Place bid</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive" leftIcon={<Trash2 />}>Delete</Button>
          <Button variant="link">Link</Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button size="sm">Small 36</Button>
          <Button size="md">Medium 44</Button>
          <Button size="lg" rightIcon={<Download />}>Large 52</Button>
          <Button disabled>Disabled</Button>
          <Button loading>Loading</Button>
          <Button loading leftIcon={<Mail />} variant="secondary">Loading icon</Button>
          <Button variant="accent" loading>Place bid</Button>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Default" htmlFor={`${p}d1`} hint="Helper text, 13px muted."><Input id={`${p}d1`} placeholder="Placeholder" /></Field>
        <Field label="With icon" htmlFor={`${p}d2`}><Input id={`${p}d2`} leading={<Search />} placeholder="Search…" trailing={<button className="text-xs">Clear</button>} /></Field>
        <Field label="Invalid" htmlFor={`${p}d3`} error="This field is required"><Input id={`${p}d3`} aria-invalid defaultValue="oops" /></Field>
        <Field label="Disabled" htmlFor={`${p}d4`} optional><Input id={`${p}d4`} disabled defaultValue="Can't edit" /></Field>
        <Field label="Money" htmlFor={`${p}d5`} hint="Formats to 2 decimals on blur"><MoneyInput id={`${p}d5`} value={money} onChange={(e) => setMoney(e.target.value)} /></Field>
        <Field label="Textarea" htmlFor={`${p}d6`}><Textarea id={`${p}d6`} placeholder="Describe the item" rows={3} /></Field>
        <Field label="Select" htmlFor={`${p}d7`}><Select id={`${p}d7`} value={sel} onValueChange={setSel} options={SELECT_OPTS} /></Field>
        <Field label="Combobox (searchable)" htmlFor={`${p}d8`}><Combobox id={`${p}d8`} placeholder="All categories" value={cat} onValueChange={setCat} options={CATEGORIES} /></Field>
        <Field label="Date and time" htmlFor={`${p}d9`}><DateTimePicker id={`${p}d9`} value={when} onChange={setWhen} min={new Date()} /></Field>
        <Field label="Select, invalid" htmlFor={`${p}d10`} error="Choose an option"><Select id={`${p}d10`} invalid value="" onValueChange={() => {}} options={SELECT_OPTS} placeholder="Choose…" /></Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-3">
          <Checkbox label="Checked" defaultChecked />
          <Checkbox label="Unchecked" />
          <Checkbox label="Indeterminate" indeterminate />
          <Checkbox label="Disabled" disabled />
          <Radio name={`${p}r`} label="Radio one" defaultChecked />
          <Radio name={`${p}r`} label="Radio two" />
          <Switch label="Live only" defaultChecked />
          <Switch label="Off" />
        </div>
        <div className="grid gap-3">
          <RadioCard name={`${p}rc`} value="a" defaultChecked title="I want to sell" description="List lots and run timed auctions." icon={<Gavel />} />
          <RadioCard name={`${p}rc`} value="b" title="I want to bid" description="Browse lots and bid live." icon={<Search />} />
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Badges</h3>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status="live" /><StatusBadge status="scheduled" /><StatusBadge status="draft" />
          <StatusBadge status="ended" outcome="sold" /><StatusBadge status="ended" outcome="unsold" />
          <EndingSoonBadge />
          <BidStateBadge state="winning" /><BidStateBadge state="outbid" /><BidStateBadge state="won" /><BidStateBadge state="lost" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card><CardHeader><CardTitle>Card</CardTitle><CardDescription>Surface, border, 16px radius, shadow-sm.</CardDescription></CardHeader><CardContent>Content</CardContent></Card>
        <Card interactive className="cursor-pointer"><CardHeader><CardTitle>Interactive card</CardTitle><CardDescription>Lifts on hover.</CardDescription></CardHeader></Card>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Countdown</h3>
        <Countdown variant="segments" endIso={later} serverNow={now} />
        <Countdown variant="segments" endIso={soon} serverNow={now} />
        <div className="flex gap-3"><Countdown endIso={later} serverNow={now} /><Countdown variant="chip" endIso={later} serverNow={now} className="bg-black/70" /></div>
      </div>

      <Table>
        <THead><TR className="hover:bg-muted"><TH>Lot</TH><TH align="right">Price</TH><TH align="right">Bids</TH></TR></THead>
        <TBody>
          <TR><TD label="Lot">Turbocharger</TD><TD label="Price" numeric>£1,240.00</TD><TD label="Bids" numeric>12</TD></TR>
          <TR><TD label="Lot">Alternator</TD><TD label="Price" numeric>£85.50</TD><TD label="Bids" numeric>3</TD></TR>
        </TBody>
      </Table>

      <Tabs defaultValue="a">
        <TabsList><TabsTrigger value="a">My bids</TabsTrigger><TabsTrigger value="b">My invoices</TabsTrigger></TabsList>
        <TabsContent value="a">First panel</TabsContent>
        <TabsContent value="b">Second panel</TabsContent>
      </Tabs>

      <div className="grid gap-3">
        <Alert variant="info" title="Info">Scheduled lots go live automatically.</Alert>
        <Alert variant="success" title="Success">Auction published.</Alert>
        <Alert variant="warning" title="Warning">Reserve not met.</Alert>
        <Alert variant="error" title="Error">Could not place the bid.</Alert>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Avatar name="Bea Buyer" size="sm" /><Avatar name="Carl Jones" /><Avatar name="Sam" size="lg" />
        <Tooltip content="Tooltip text"><Button variant="secondary" size="sm">Hover me</Button></Tooltip>
        <Sheet>
          <SheetTrigger render={<Button variant="secondary" size="sm" />}>Open dialog</SheetTrigger>
          <SheetContent side="center" title="Confirm bid" description="Bids are binding.">
            <div className="flex justify-end gap-2"><SheetClose render={<Button variant="secondary" />}>Back</SheetClose><Button variant="accent">Confirm bid</Button></div>
          </SheetContent>
        </Sheet>
        <Sheet>
          <SheetTrigger render={<Button variant="secondary" size="sm" />}>Open sheet</SheetTrigger>
          <SheetContent title="Place a bid" description="Bottom sheet on mobile.">Sheet body</SheetContent>
        </Sheet>
        <Button size="sm" variant="ghost" onClick={() => toast.success("Saved", { description: "Your changes are live." })}>Toast success</Button>
        <Button size="sm" variant="ghost" onClick={() => toast.error("Could not save")}>Toast error</Button>
        <Button size="sm" variant="ghost" onClick={() => toast.info("Heads up")}>Toast info</Button>
      </div>

      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Auctions", href: "/auctions" }, { label: "Turbocharger" }]} />
      <Pagination page={2} hasPrev hasNext onPageChange={() => {}} />

      <div className="space-y-2">
        <Skeleton className="h-5 w-1/2" /><Skeleton className="h-5 w-1/3" /><Skeleton className="h-24 w-full rounded-2xl" />
      </div>

      <PhotoPicker value={photos} onChange={setPhotos} />
    </div>
  );
}

export default function DevUiPage() {
  const { theme } = useTheme();
  return (
    <Container className="space-y-12 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold">UI kit</h1>
          <p className="text-muted-foreground">Every component and state, light and dark side by side. Page theme: {theme}.</p>
        </div>
        <ThemeToggle />
      </header>
      <Section id="all" title="Components"><Both><Demo /></Both></Section>
    </Container>
  );
}
