import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * Fixed-ratio image box (no layout shift). The API already serves pre-sized derivatives
 * (300px thumb, 800px web), so Next's optimizer is skipped: its server cannot reach the API
 * from inside Docker, and re-encoding would add nothing. Below-the-fold images lazy-load.
 */
export function LotImage({
  src,
  alt,
  sizes,
  priority,
  className,
  imgClassName,
}: {
  src: string | null | undefined;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {src && (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          unoptimized
          priority={priority}
          loading={priority ? undefined : "lazy"}
          className={cn("object-cover", imgClassName)}
        />
      )}
    </div>
  );
}
