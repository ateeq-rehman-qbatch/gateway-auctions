"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { ActionBar } from "@/components/layout/action-bar";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { RadioCard } from "@/components/ui/radio";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/features/auth/form-field";
import { ApiError } from "@/lib/api";
import { useSaveLot } from "./api";
import { CATEGORIES, CONDITIONS, MAX_PHOTOS, MIN_PHOTOS, VAT_RATES } from "./constants";
import { PhotoPicker, type PhotoItem } from "./photo-picker";
import type { Lot } from "./types";

const schema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Keep the title under 200 characters"),
  description: z.string().trim().min(1, "Description is required"),
  category: z.enum(CATEGORIES.map((c) => c.value) as [string, ...string[]]),
  condition: z.enum(CONDITIONS.map((c) => c.value) as [string, ...string[]]),
  part_number: z.string().trim().max(100).optional(),
  vat_rate: z.enum(["0", "5", "20"]),
  photos: z
    .array(z.custom<PhotoItem>())
    .min(MIN_PHOTOS, "Add 2 to 3 photos.")
    .max(MAX_PHOTOS, "Add 2 to 3 photos."),
});
type Values = z.infer<typeof schema>;

export function LotForm({ lot }: { lot?: Lot }) {
  const router = useRouter();
  const save = useSaveLot(lot?.id);
  const locked = lot?.auction_status === "live" || lot?.auction_status === "ended";

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: {
      title: lot?.title ?? "",
      description: lot?.description ?? "",
      category: lot?.category ?? "engine",
      condition: lot?.condition ?? "used",
      part_number: lot?.part_number ?? "",
      vat_rate: String(lot?.vat_rate ?? 20) as Values["vat_rate"],
      photos:
        lot?.images.map((i) => ({ key: `existing-${i.id}`, url: i.web, id: i.id })) ?? [],
    },
  });

  async function onSubmit(v: Values) {
    const fd = new FormData();
    fd.append("description", v.description);
    if (!locked) {
      fd.append("title", v.title);
      fd.append("category", v.category);
      fd.append("condition", v.condition);
      fd.append("part_number", v.part_number ?? "");
      fd.append("vat_rate", v.vat_rate);
      v.photos.forEach((p) => p.file && fd.append("images", p.file));
      if (lot) fd.append("image_layout", JSON.stringify(v.photos.map((p) => (p.file ? null : p.id))));
    }
    try {
      const saved = await save.mutateAsync(fd);
      if (lot) {
        toast.success("Lot updated.");
        router.push("/sell/lots");
      } else {
        toast.success(`Lot ${saved.lot_number} created. Now set up its auction.`);
        router.push(`/sell/lots/${saved.id}/auction`);
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) {
        let shown = false;
        for (const [name, message] of Object.entries(e.fieldErrors)) {
          const field = name === "images" || name === "image_layout" || name === "remove_image_ids" ? "photos" : name;
          if (field in schema.shape) {
            setError(field as keyof Values, { message });
            shown = true;
          } else {
            toast.error(message);
            shown = true;
          }
        }
        if (!shown) toast.error("Please check the form and try again.");
      } else {
        toast.error("Something went wrong. Please try again.");
      }
    }
  }

  const busy = isSubmitting || save.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {locked && (
        <Alert variant="warning" className="mb-6">
          This lot&apos;s auction is {lot?.auction_status}. Only the description can be edited.
        </Alert>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Item details</CardTitle>
            <CardDescription>What are you selling?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <FormField label="Title" disabled={locked} error={errors.title} {...register("title")} />
            <Field label="Description" htmlFor="description" error={errors.description?.message}>
              <Textarea id="description" rows={6} aria-invalid={errors.description ? true : undefined} {...register("description")} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Category" htmlFor="category">
                <Controller
                  control={control}
                  name="category"
                  render={({ field }) => <Select id="category" value={field.value} onValueChange={field.onChange} options={CATEGORIES} disabled={locked} />}
                />
              </Field>
              <Field label="Condition" htmlFor="condition">
                <Controller
                  control={control}
                  name="condition"
                  render={({ field }) => <Select id="condition" value={field.value} onValueChange={field.onChange} options={CONDITIONS} disabled={locked} />}
                />
              </Field>
            </div>
            <FormField label="Part number" optional disabled={locked} error={errors.part_number} {...register("part_number")} />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Photos</CardTitle>
              <CardDescription>2 to 3 photos. The first one is the cover image.</CardDescription>
            </CardHeader>
            <CardContent>
              <Controller
                control={control}
                name="photos"
                render={({ field }) => (
                  <PhotoPicker value={field.value} onChange={(next) => field.onChange(next)} disabled={locked || busy} uploading={busy} />
                )}
              />
              {errors.photos?.message && errors.photos.message !== "Add 2 to 3 photos." && !locked && (
                <p role="alert" className="mt-3 text-sm font-medium text-danger-strong">
                  {errors.photos.message}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>VAT</CardTitle>
              <CardDescription>The rate applied to this lot when it is invoiced.</CardDescription>
            </CardHeader>
            <CardContent>
              <fieldset disabled={locked} className="grid gap-2">
                <legend className="sr-only">VAT rate</legend>
                {VAT_RATES.map((r) => (
                  <RadioCard key={r.value} value={String(r.value)} title={r.label} className="min-h-14 items-center py-3" {...register("vat_rate")} />
                ))}
              </fieldset>
            </CardContent>
          </Card>
        </div>
      </div>

      <ActionBar>
        <p className="mr-auto hidden text-sm text-muted-foreground sm:block">{lot ? "Changes apply as soon as you save." : "You will set up the auction next."}</p>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={!isValid} loading={busy}>
          {lot ? "Save changes" : "Create lot"}
        </Button>
      </ActionBar>
    </form>
  );
}
