"use client";

import { ArrowLeft, ArrowRight, ImagePlus, X } from "lucide-react";
import { useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ACCEPTED_TYPES, MAX_PHOTO_BYTES, MAX_PHOTOS, MIN_PHOTOS } from "./constants";

export type PhotoItem = {
  key: string;
  url: string;
  /** Present for newly added files. */
  file?: File;
  /** Present for photos already stored on the server. */
  id?: number;
};

type Props = {
  value: PhotoItem[];
  onChange: (next: PhotoItem[]) => void;
  disabled?: boolean;
  /** Shimmer over new files while the form is being sent. */
  uploading?: boolean;
};

/** Drag-and-drop photo dropzone with thumbnails, a Cover badge on the first image and hover-to-remove. */
export function PhotoPicker({ value, onChange, disabled, uploading }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  function addFiles(list: FileList | File[]) {
    const files = Array.from(list);
    const issues: string[] = [];
    const ok: PhotoItem[] = [];
    for (const f of files) {
      if (!ACCEPTED_TYPES.includes(f.type)) {
        issues.push(`${f.name}: only JPEG, PNG or WebP images are allowed.`);
      } else if (f.size > MAX_PHOTO_BYTES) {
        issues.push(`${f.name}: larger than 5 MB.`);
      } else {
        ok.push({ key: `${f.name}-${f.size}-${crypto.randomUUID()}`, url: URL.createObjectURL(f), file: f });
      }
    }
    const room = MAX_PHOTOS - value.length;
    if (ok.length > room) {
      issues.push(
        room > 0
          ? `You can add at most ${MAX_PHOTOS} photos. Only the first ${room} new file${room === 1 ? "" : "s"} ${room === 1 ? "was" : "were"} added.`
          : `You already have ${MAX_PHOTOS} photos. Remove one to add another.`,
      );
      ok.slice(room).forEach((p) => URL.revokeObjectURL(p.url));
    }
    setProblems(issues);
    if (room > 0 && ok.length) onChange([...value, ...ok.slice(0, room)]);
  }

  function remove(index: number) {
    const item = value[index];
    if (item.file) URL.revokeObjectURL(item.url);
    setProblems([]);
    onChange(value.filter((_, i) => i !== index));
  }

  function move(index: number, delta: -1 | 1) {
    const next = [...value];
    const target = index + delta;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  const count = value.length;
  const valid = count >= MIN_PHOTOS && count <= MAX_PHOTOS;
  const full = count >= MAX_PHOTOS;
  const blocked = disabled || full;

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!blocked) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!blocked) addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-[border-color,background-color] duration-150 ease-out",
          dragging ? "border-primary bg-primary-soft/50" : "border-input hover:border-input-hover",
          blocked && "opacity-60",
        )}
      >
        <span className={cn("grid size-12 place-items-center rounded-full transition-colors duration-150", dragging ? "bg-primary text-primary-foreground" : "bg-primary-soft text-primary-strong")}>
          <ImagePlus className="size-6" aria-hidden />
        </span>
        <p className="text-sm font-semibold">
          Drag photos here or{" "}
          <button
            type="button"
            disabled={blocked}
            onClick={() => inputRef.current?.click()}
            className="rounded-sm text-primary-strong underline underline-offset-4 hover:no-underline disabled:no-underline"
          >
            browse
          </button>
        </p>
        <p className="text-xs text-muted-foreground">JPEG, PNG or WebP, up to 5 MB each</p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          multiple
          hidden
          aria-label="Choose photos"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <p role={valid ? undefined : "status"} className={cn("text-[13px]", valid ? "text-muted-foreground" : "font-medium text-danger-strong")}>
        {valid
          ? `${count} of ${MAX_PHOTOS} photos added. The first photo is the cover.`
          : count === 0
            ? "Add 2 to 3 photos."
            : count === 1
              ? "Add 1 more photo (2 to 3 are required)."
              : "Add 2 to 3 photos."}
      </p>

      {problems.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-xl bg-danger-soft p-3 text-sm text-danger-strong">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {count > 0 && (
        <ul className="grid grid-cols-3 gap-3">
          {value.map((p, i) => (
            <li key={p.key} className="group space-y-1.5">
              <div className="relative aspect-square overflow-hidden rounded-xl bg-muted ring-1 ring-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                {i === 0 && <Badge variant="primary" className="absolute top-1.5 left-1.5 bg-primary text-primary-foreground">Cover</Badge>}
                {uploading && p.file && <div aria-hidden className="skeleton animate-shimmer absolute inset-0 opacity-70" />}
                <button
                  type="button"
                  aria-label={`Remove photo ${i + 1}`}
                  disabled={disabled}
                  onClick={() => remove(i)}
                  className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-black/65 text-white opacity-100 transition-opacity duration-150 hover:bg-danger focus-visible:opacity-100 disabled:hidden sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <div className="flex justify-center gap-1">
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move photo ${i + 1} earlier`} disabled={disabled || i === 0} onClick={() => move(i, -1)}>
                  <ArrowLeft />
                </Button>
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move photo ${i + 1} later`} disabled={disabled || i === count - 1} onClick={() => move(i, 1)}>
                  <ArrowRight />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
