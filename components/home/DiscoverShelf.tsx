"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Compass } from "lucide-react";

import { SectionHeader } from "@/components/common/SectionHeader";
import { TabBar, useTabIndicator } from "@/components/common/TabIndicator";
import { SmartImage } from "@/components/ui/SmartImage";
import type { AnimeCardModel } from "@/lib/providers/types";
import { cn } from "@/lib/utils/cn";
export interface DiscoverList {
  title: string;
  items: AnimeCardModel[];
  href: string;
}

const STEP_MS = 5000;

export function DiscoverShelf({ lists }: { lists: DiscoverList[] }) {
  const filled = lists.filter((l) => l.items.length > 0);
  const [selected, setSelected] = useState(filled[0]?.title ?? "");
  const current = filled.find((l) => l.title === selected) ?? filled[0];
  const sectionRef = useRef<HTMLElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(false);
  const title = current?.title;
  const index = Math.max(0, filled.findIndex((l) => l.title === title));
  const titleAt = (i: number) => filled[(i + filled.length) % filled.length]?.title;
  const prevTitle = titleAt(index - 1);
  const nextTitle = titleAt(index + 1);
  const { bindTrack, bindBtn, barStyle } = useTabIndicator(title ?? "");

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setInView(!!entry?.isIntersecting), {
      threshold: 0.35,
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const strip = stripRef.current;
    const tab = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!strip || !tab) return;
    strip.scrollTo({ left: tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
  }, [title]);

  useEffect(() => {
    if (hovered || focused || !inView || !nextTitle) return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.dataset.reduceMotion === "true"
    )
      return;
    const id = window.setInterval(() => {
      if (!document.hidden) setSelected(nextTitle);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [hovered, focused, inView, nextTitle]);

  const go = (dir: 1 | -1) => {
    const target = dir < 0 ? prevTitle : nextTitle;
    if (target) setSelected(target);
  };

  if (!current) return null;

  return (
    <section
      ref={sectionRef}
      aria-label="Discover"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(e) => setFocused(e.target.matches(":focus-visible"))}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocused(false)}
    >
      <SectionHeader
        title="Discover"
        icon={<Compass className="size-5" />}
        href={current.href}
        seeAllLabel="View more"
      />
      <div ref={stripRef} className="relative mb-5 overflow-x-auto [scrollbar-width:none]">
        <div ref={bindTrack} className="relative mx-auto flex w-max gap-6 text-sm font-semibold">
          {filled.map((l) => (
            <button
              key={l.title}
              ref={bindBtn(l.title)}
              type="button"
              aria-pressed={l === current}
              onClick={() => setSelected(l.title)}
              className={cn(
                "whitespace-nowrap pb-2.5 pt-1 transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-frost",
                l === current ? "text-frost" : "text-muted hover:text-snow",
              )}
            >
              {l.title}
            </button>
          ))}
          <TabBar barStyle={barStyle} />
        </div>
      </div>
      <div className="group/shelf relative">
        <div
          className="-my-2 overflow-hidden py-2"
          onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            const dx = (e.changedTouches[0]?.clientX ?? 0) - (touchX.current ?? 0);
            if (touchX.current != null && Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
            touchX.current = null;
          }}
        >
          <div
            className="flex gap-6 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(calc(${-index} * (100% + 1.5rem)))` }}
          >
            {filled.map((l) => (
              <ol
                key={l.title}
                inert={l !== current}
                className="grid w-full shrink-0 grid-cols-2 content-start gap-3 sm:grid-cols-3 lg:grid-cols-6"
              >
                {l.items.map((a, i) => (
                  <li key={a.id} className="min-w-0">
                    <Link href={`/anime/${a.id}`} title={a.title} className="group block rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-frost">
                      <span className="relative block aspect-[1/2] overflow-hidden rounded-md bg-surface-2 shadow-[var(--shadow-soft)] transition-transform duration-300 ease-out group-hover:-translate-y-1.5 motion-reduce:transform-none">
                        {a.poster && (
                          <SmartImage
                            src={a.poster}
                            alt=""
                            fill
                            sizes="(min-width:1024px) 320px, 50vw"
                            className="object-cover object-[center_25%] group-hover:scale-105"
                          />
                        )}
                        <span className="absolute inset-0 flex flex-col items-start justify-end gap-3 bg-gradient-to-t from-base via-base/55 to-transparent p-3">
                          <span className="line-clamp-1 min-h-0 rotate-180 text-sm font-semibold text-snow [text-shadow:0_1px_8px_rgba(0,0,0,0.9)] [writing-mode:vertical-rl] group-hover:text-frost">
                            {a.title}
                          </span>
                          <span aria-hidden className="font-display text-3xl font-bold leading-none text-frost">
                            {i + 1}
                          </span>
                        </span>
                        <span aria-hidden className="absolute inset-0 rounded-md ring-1 ring-inset ring-white/10" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            ))}
          </div>
        </div>
      {([-1, 1] as const).map((dir) => {
        const Icon = dir < 0 ? ChevronLeft : ChevronRight;
        return (
          <button
            key={dir}
            type="button"
            onClick={() => go(dir)}
            aria-label={dir < 0 ? "Previous" : "Next"}
            className={cn(
              "absolute top-1/2 hidden -translate-y-1/2 rounded-full bg-base/80 p-2 text-snow ring-1 ring-line transition-colors hover:text-frost focus-visible:outline-2 focus-visible:outline-frost sm:block sm:opacity-0 sm:transition-opacity sm:focus-visible:opacity-100 sm:group-hover/shelf:opacity-100",
              dir < 0 ? "-left-3" : "-right-3",
            )}
          >
            <Icon className="size-6" />
          </button>
        );
      })}
      </div>
    </section>
  );
}
