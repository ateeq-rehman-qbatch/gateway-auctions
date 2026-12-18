"use client"

import * as React from "react"
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import Link from "next/link"

import { cn } from "@/lib/utils"

const tabClass =
  "relative -mb-px inline-flex h-11 items-center gap-2 border-b-2 border-transparent px-4 text-sm font-semibold whitespace-nowrap text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const tabActive = "border-primary text-primary-strong hover:text-primary-strong"

function Tabs(props: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root {...props} />
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return <TabsPrimitive.List className={cn("flex gap-1 overflow-x-auto border-b border-border", className)} {...props} />
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return <TabsPrimitive.Tab className={cn(tabClass, "data-active:border-primary data-active:text-primary-strong", className)} {...props} />
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel className={cn("pt-6 outline-none", className)} {...props} />
}

/** Route-based tabs (links) styled exactly like <Tabs>. */
function TabLinks({ label, items, activeHref }: { label: string; items: { href: string; label: string }[]; activeHref: string }) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b border-border">
      {items.map((t) => {
        const active = activeHref.startsWith(t.href)
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn(tabClass, active && tabActive)}>
            {t.label}
          </Link>
        )
      })}
    </nav>
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, TabLinks }
