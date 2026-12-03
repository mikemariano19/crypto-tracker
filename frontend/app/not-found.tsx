import type { Metadata } from "next";
import Link from "@/components/IntentLink";

export const metadata: Metadata = { title: "Page not found | Crypto Tracker" };

export default function NotFound() {
  return (
    <div className="flex flex-col items-center gap-2 py-24 text-center">
      <h1 className="text-xl font-bold">Page not found</h1>
      <p className="max-w-xs text-sm text-muted-foreground">
        The link may be old or mistyped. Every coin is still in the market table.
      </p>
      <Link
        href="/"
        className="mt-3 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
      >
        Go to the market
      </Link>
    </div>
  );
}
