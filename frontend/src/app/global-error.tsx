"use client";

import "./globals.css";
import { Button } from "@/components/ui/button";

// Last-resort boundary: replaces the root layout, so it imports the tokens itself.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-GB">
      <body className="grid min-h-screen place-items-center bg-background p-6 text-center font-sans text-foreground">
        <main className="space-y-4">
          <h1 className="text-3xl font-bold">Something went wrong</h1>
          <p className="text-muted-foreground">Please try again in a moment.</p>
          <Button size="lg" onClick={reset}>Try again</Button>
        </main>
      </body>
    </html>
  );
}
