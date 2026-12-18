import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Friendly empty state: icon in a tinted circle, title, hint and optional action. */
export function EmptyState({
  icon,
  title,
  children,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-14 text-center", className)}>
      <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary-strong [&_svg]:size-7">{icon}</span>
      <h2 className="text-xl font-semibold">{title}</h2>
      {children && <div className="flex max-w-sm flex-col items-center gap-3 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, className }: { message: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center gap-3 rounded-2xl border border-danger/30 bg-danger-soft px-6 py-10 text-center", className)}>
      <AlertTriangle className="size-8 text-danger-strong" aria-hidden />
      <p className="font-medium text-danger-strong">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
