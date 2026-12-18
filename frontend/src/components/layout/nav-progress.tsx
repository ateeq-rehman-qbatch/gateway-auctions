"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

/** Slim top progress bar for client navigations: starts on internal link clicks, finishes when the route changes. */
export function NavProgress() {
  const pathname = usePathname();
  const [value, setValue] = useState(0);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const failsafe = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef(false);

  const done = useCallback(() => {
    if (!active.current) return;
    active.current = false;
    if (timer.current) clearInterval(timer.current);
    if (failsafe.current) clearTimeout(failsafe.current);
    setValue(1);
    setTimeout(() => {
      setVisible(false);
      setValue(0);
    }, 250);
  }, []);

  const start = useCallback(() => {
    if (active.current) return;
    active.current = true;
    setVisible(true);
    setValue(0.08);
    timer.current = setInterval(() => setValue((v) => v + (0.92 - v) * 0.12), 200);
    failsafe.current = setTimeout(done, 10_000);
  }, [done]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      start();
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [start]);

  useEffect(() => {
    done();
  }, [pathname, done]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
      <div
        className="h-full origin-left bg-gradient-brand shadow-[0_0_8px_hsl(var(--primary)/0.6)] transition-[transform,opacity] duration-200 ease-out"
        style={{ transform: `scaleX(${value})`, opacity: visible ? 1 : 0 }}
      />
    </div>
  );
}
