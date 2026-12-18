"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { useState } from "react";

import { LotImage } from "@/components/shared/lot-image";
import { cn } from "@/lib/utils";
import type { LotImage as LotImageData } from "@/features/lots/types";

export function Gallery({ images, title }: { images: LotImageData[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const current = images[index];
  const step = (d: number) => setIndex((i) => (i + d + images.length) % images.length);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
    else return;
    e.preventDefault();
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setZoom(true)}
        aria-label="Zoom photo"
        className="group relative block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-border shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <LotImage
          key={current?.id}
          src={current?.web}
          alt={`${title}, photo ${index + 1} of ${images.length}`}
          sizes="(min-width: 1024px) 700px, 100vw"
          priority={index === 0}
          className="aspect-[4/3]"
          imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        <span className="absolute right-3 bottom-3 grid size-10 place-items-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-transform duration-150 group-hover:scale-110">
          <ZoomIn className="size-5" aria-hidden />
        </span>
      </button>

      {images.length > 1 && (
        <div role="tablist" aria-label="Photos" className="flex gap-3 overflow-x-auto p-1" onKeyDown={onKeyDown}>
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show photo ${i + 1}`}
              tabIndex={i === index ? 0 : -1}
              onClick={() => setIndex(i)}
              className={cn(
                "size-16 shrink-0 overflow-hidden rounded-xl border-2 bg-muted transition-[opacity,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:size-20",
                i === index ? "border-primary" : "border-transparent opacity-70 hover:opacity-100",
              )}
            >
              <LotImage src={img.thumb} alt="" sizes="80px" className="size-full" />
            </button>
          ))}
        </div>
      )}

      <DialogPrimitive.Root open={zoom} onOpenChange={setZoom}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/85 transition-opacity duration-250 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <DialogPrimitive.Popup
            className="fixed inset-0 z-50 flex items-center justify-center p-4 outline-none transition-[opacity,transform] duration-250 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
            onKeyDown={onKeyDown}
          >
            <DialogPrimitive.Title className="sr-only">{`${title}, photo ${index + 1} of ${images.length}`}</DialogPrimitive.Title>
            <div className="relative h-full max-h-[85vh] w-full max-w-5xl">
              <LotImage src={current?.web} alt={`${title}, photo ${index + 1} of ${images.length}`} sizes="100vw" className="size-full rounded-2xl bg-transparent" imgClassName="object-contain" />
            </div>
            <DialogPrimitive.Close aria-label="Close" className="absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25">
              <X className="size-5" aria-hidden />
            </DialogPrimitive.Close>
            {images.length > 1 && (
              <>
                <button type="button" aria-label="Previous photo" onClick={() => step(-1)} className="absolute left-4 grid size-11 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25">
                  <ChevronLeft className="size-5" aria-hidden />
                </button>
                <button type="button" aria-label="Next photo" onClick={() => step(1)} className="absolute right-4 grid size-11 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25">
                  <ChevronRight className="size-5" aria-hidden />
                </button>
              </>
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
