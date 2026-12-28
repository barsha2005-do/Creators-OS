"use client";

import { Button } from "@/components/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <h1 className="text-2xl">This page did not load</h1>
      <p className="text-muted mt-2 mb-6">Postroom could not reach its server. Your posts and schedule are safe.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
