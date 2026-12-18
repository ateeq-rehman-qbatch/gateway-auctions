import { ArrowRight, Home } from "lucide-react";
import Link from "next/link";

import { Container } from "@/components/layout/page";
import { ErrorArt } from "@/components/shared/error-art";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Container className="flex flex-col items-center gap-4 py-16 text-center lg:py-24">
      <ErrorArt kind="404" />
      <p className="num font-heading text-6xl font-extrabold text-gradient-brand">404</p>
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="max-w-md text-muted-foreground">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <Button size="lg" leftIcon={<Home />} nativeButton={false} render={<Link href="/" />}>Go home</Button>
        <Button size="lg" variant="secondary" rightIcon={<ArrowRight />} nativeButton={false} render={<Link href="/auctions" />}>Browse auctions</Button>
      </div>
    </Container>
  );
}
