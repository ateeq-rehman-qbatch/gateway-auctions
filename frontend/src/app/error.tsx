"use client";

import { Home, RotateCw } from "lucide-react";
import Link from "next/link";

import { Container } from "@/components/layout/page";
import { ErrorArt } from "@/components/shared/error-art";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Container role="alert" className="flex flex-col items-center gap-4 py-16 text-center lg:py-24">
      <ErrorArt kind="error" />
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <p className="max-w-md text-muted-foreground">An unexpected error occurred. Please try again, and if it keeps happening, come back in a few minutes.</p>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <Button size="lg" leftIcon={<RotateCw />} onClick={reset}>Try again</Button>
        <Button size="lg" variant="secondary" leftIcon={<Home />} nativeButton={false} render={<Link href="/" />}>Go home</Button>
      </div>
    </Container>
  );
}
