import type { Metadata } from "next";
import Link from "next/link";
import { Snowflake } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <div className="grid place-items-center gap-4 py-24 text-center">
      <Snowflake className="size-10 text-frost" />
      <h1 className="text-3xl font-bold">Lost in the snow</h1>
      <p className="max-w-sm text-sm text-muted">
        This page drifted away. Let’s get you back to the catalogue.
      </p>
      <Link
        href="/"
        className="press text-btn mt-1 flex h-10 items-center rounded-[var(--radius-btn)] bg-frost px-5 on-frost"
      >
        Back home
      </Link>
    </div>
  );
}
