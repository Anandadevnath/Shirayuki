import Link from "next/link";
import Image from "next/image";
import { AZ_LETTERS, azLabel } from "@/lib/utils/format";

const QUICK_LINKS = [
  { href: "/category", label: "Category" },
  { href: "/schedule", label: "Release Schedule" },
  { href: "/az/all", label: "Browse A–Z" },
];

const LEGAL = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/dmca", label: "DMCA" },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-10 overflow-hidden border-t border-line/70">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-frost/40 to-transparent"
      />

      <div className="relative mx-auto w-full max-w-[1460px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-5 text-center">
          <div className="flex translate-x-5 items-center sm:translate-x-8">
            <span className="relative h-20 w-[4.5rem] shrink-0 sm:h-24 sm:w-20">
              <Image
                src="/logos/shirayuki2-sm.webp"
                alt=""
                fill
                sizes="80px"
                className="object-contain"
              />
            </span>
            <span className="relative -ml-6 h-16 w-52 sm:-ml-4 sm:h-20 sm:w-64">
              <Image
                src="/logos/text-sm.png"
                alt="Shirayuki"
                fill
                sizes="256px"
                className="object-contain object-left"
              />
            </span>
          </div>

          <p className="text-desc max-w-md text-muted">
            Your destination for streaming anime in pure focus: thousands of episodes in HD,
            skip-intro, and continue-watching. No ads.
          </p>

        </div>

        <nav className="mt-11 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium text-muted" aria-label="Footer quick links">
          {QUICK_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="tap-24 rounded-sm transition-colors duration-200 hover:text-frost focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost">
              {l.label}
            </Link>
          ))}
        </nav>

        <nav className="mt-8 flex flex-wrap justify-center gap-1.5" aria-label="Browse A–Z">
          {AZ_LETTERS.map((l) => (
            <Link
              key={l}
              href={`/az/${l}`}
              className="grid h-10 min-w-10 sm:h-8 sm:min-w-8 place-items-center rounded-md border border-line bg-base/40 px-2 text-xs font-semibold text-muted transition-colors duration-200 hover:border-frost/40 hover:bg-frost-soft hover:text-frost focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost"
            >
              {azLabel(l)}
            </Link>
          ))}
        </nav>

        <div className="mt-12 flex flex-col gap-3 border-t border-line/60 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-faint">
            © {year} <span className="font-semibold text-muted">Shirayuki</span>. All rights reserved.
          </p>
          <div className="flex items-center gap-5 text-xs text-muted">
            {LEGAL.map((l) => (
              <Link key={l.href} href={l.href} className="tap-24 rounded-sm transition-colors duration-200 hover:text-frost focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
        <p className="text-caption mt-3 text-faint">
          Shirayuki does not store any files on its server. All content is provided by
          non-affiliated third parties. For educational / demo use only.
        </p>
      </div>
    </footer>
  );
}
