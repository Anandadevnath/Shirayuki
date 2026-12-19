"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Search, UserRound } from "lucide-react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils/cn";
import { prefetchSearchIndex } from "@/lib/search";
import { useSessionUser } from "@/lib/auth/use-session-user";
import { NAVBAR_ITEMS, isActive } from "@/lib/nav/config";
import { NavDrawer } from "@/components/layout/NavDrawer";

const CommandPalette = dynamic(
  () => import("@/components/search/CommandPalette").then((m) => m.CommandPalette),
  { ssr: false },
);

const RAIL_QUERY = "(min-width: 768px)";

export function Nav() {
  const pathname = usePathname();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteMounted, setPaletteMounted] = useState(false);
  const [railVisible, setRailVisible] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);

  const { user: sessionUser } = useSessionUser();
  const accountLabel = sessionUser?.name?.trim() || sessionUser?.email?.split("@")[0] || "Account";
  const accountInitial = (accountLabel[0] ?? "A").toUpperCase();

  const openPalette = useCallback(() => {
    setPaletteMounted(true);
    setPaletteOpen(true);
  }, []);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const onScroll = () => {
      el.dataset.scrolled = window.scrollY > 8 ? "1" : "0";
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia(RAIL_QUERY);
    const sync = () => setRailVisible(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (pathname.startsWith("/watch/")) return;
    const ric = (cb: () => void, timeout: number) => {
      if (typeof (window as unknown as { requestIdleCallback?: (c: () => void, opts?: { timeout: number }) => number }).requestIdleCallback === "function") {
        (window as unknown as { requestIdleCallback: (c: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(cb, { timeout });
      } else {
        setTimeout(cb, timeout);
      }
    };
    ric(() => prefetchSearchIndex(), 1500);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPalette]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <>
      <header
        ref={headerRef}
        data-scrolled="0"
        className="nav-glass sticky top-0 z-40 w-full transition-[background-color,backdrop-filter,-webkit-backdrop-filter,border-color] duration-300"
      >
        <nav
          className="mx-auto flex h-16 w-full max-w-[1460px] items-center gap-1.5 px-4 sm:px-6 lg:gap-3 lg:px-8"
          aria-label="Primary"
        >
          <Link
            href="/"
            className="group flex shrink-0 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost"
            aria-label="Shirayuki — Home"
          >
            <span className="relative h-16 w-14 shrink-0">
              <Image
                src="/logos/shirayuki2.png"
                alt=""
                fill
                sizes="56px"
                className="object-contain"
                priority
              />
            </span>
            <span className="relative -ml-3 hidden h-16 w-44 sm:inline-block">
              <Image
                src="/logos/text.png"
                alt="Shirayuki"
                fill
                sizes="240px"
                className="object-contain object-left"
              />
            </span>
          </Link>

          <ul className="ml-1 hidden items-center gap-0.5 md:flex lg:ml-3">
            {NAVBAR_ITEMS.map((l) => {
              const active = isActive(pathname, l.href);
              return (
                <li key={l.id}>
                  <Link
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "text-meta nav-link-glow relative inline-flex items-center rounded-sm px-2.5 py-2 transition-colors duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost lg:px-3",
                      active ? "text-snow" : "text-muted hover:text-snow",
                    )}
                  >
                    {l.label}
                    <span
                      aria-hidden
                      className={cn(
                        "pointer-events-none absolute inset-x-2 -bottom-0.5 h-px origin-left bg-gradient-to-r from-frost via-frost-deep to-frost transition-transform duration-300 ease-out",
                        active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
                      )}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="ml-auto flex items-center gap-1.5 lg:gap-2">
            <button
              onClick={openPalette}
              className="nav-cta-glass group text-meta flex items-center gap-2 rounded-sm border border-line/70 px-2.5 py-2 text-faint transition-[border-color,color,background-color,backdrop-filter] duration-200 ease-out hover:border-frost/50 hover:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost lg:px-3"
              aria-label="Search anime"
              aria-keyshortcuts="Meta+K Control+K"
            >
              <Search className="size-4 transition-colors duration-200 group-hover:text-frost" />
              <span className="hidden xl:inline">Search anime…</span>
              <kbd className="ml-2 hidden rounded border border-line bg-base px-1.5 py-0.5 font-accent text-[11px] text-faint xl:inline">
                ⌘K
              </kbd>
            </button>

            <Link
              href="/settings?tab=account"
              className="nav-cta-glass group flex items-center gap-2 rounded-sm border border-line/70 px-2.5 py-2 text-faint transition-[border-color,color,background-color,backdrop-filter] duration-200 ease-out hover:border-frost/50 hover:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost"
              aria-label={sessionUser ? `Signed in as ${accountLabel}` : "Account & settings"}
            >
              {sessionUser?.image ? (
                <Image
                  src={sessionUser.image}
                  alt=""
                  width={20}
                  height={20}
                  className="size-5 rounded-full object-cover ring-1 ring-line/70"
                />
              ) : sessionUser ? (
                <span
                  aria-hidden="true"
                  className="grid size-5 place-items-center rounded-full bg-frost/20 font-accent text-[11px] font-semibold uppercase text-frost"
                >
                  {accountInitial}
                </span>
              ) : (
                <UserRound className="size-4 transition-colors duration-200 group-hover:text-frost" />
              )}
              <span className="text-meta hidden max-w-[9rem] truncate lg:inline">
                {sessionUser ? accountLabel : "Account"}
              </span>
            </Link>

            <button
              ref={drawerTriggerRef}
              onClick={() => setMenuOpen((v) => !v)}
              className="nav-cta-glass group flex items-center rounded-sm border border-line/70 p-2 text-faint transition-[border-color,color,background-color,backdrop-filter] duration-200 ease-out hover:border-frost/50 hover:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              aria-controls="site-nav-drawer"
            >
              <HamburgerIcon open={menuOpen} />
            </button>
          </div>
        </nav>
      </header>

      <NavDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        pathname={pathname}
        railVisible={railVisible}
        triggerRef={drawerTriggerRef}
      />

      {paletteMounted && (
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      )}
    </>
  );
}

function HamburgerIcon({ open }: { open: boolean }) {
  return (
    <span aria-hidden className="relative block size-5">
      <span
        className={cn(
          "absolute left-0 top-1/2 block h-0.5 w-5 -translate-y-1/2 rounded-full bg-current transition-[transform,opacity] duration-300 ease-out",
          open ? "rotate-45" : "-translate-y-[6px]",
        )}
      />
      <span
        className={cn(
          "absolute left-0 top-1/2 block h-0.5 w-5 -translate-y-1/2 rounded-full bg-current transition-[transform,opacity] duration-200 ease-out",
          open ? "scale-x-0 opacity-0" : "opacity-100",
        )}
      />
      <span
        className={cn(
          "absolute left-0 top-1/2 block h-0.5 w-5 -translate-y-1/2 rounded-full bg-current transition-[transform,opacity] duration-300 ease-out",
          open ? "-rotate-45" : "translate-y-[6px]",
        )}
      />
    </span>
  );
}
