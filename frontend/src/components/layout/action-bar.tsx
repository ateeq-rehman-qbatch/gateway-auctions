/** Sticky bottom bar for form actions (Save / Cancel). Sits above content, blurred, full-bleed. */
export function ActionBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-30 -mx-4 mt-8 border-t border-border bg-background/90 px-4 py-3 shadow-[0_-8px_24px_hsl(var(--foreground)/0.06)] backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-end gap-3">{children}</div>
    </div>
  );
}
