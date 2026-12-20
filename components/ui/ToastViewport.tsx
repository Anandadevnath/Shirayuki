"use client";

import { useEffect } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useToastStore, type ToastItem } from "@/lib/stores/toast";
import { cn } from "@/lib/utils/cn";

const DURATION_MS = { success: 3500, info: 4000, error: 6000 } as const;

const STYLE = {
  success: { Icon: CheckCircle2, cls: "border-frost/40 text-frost" },
  info: { Icon: Info, cls: "border-line text-snow" },
  error: { Icon: XCircle, cls: "border-red-400/50 text-red-300" },
} as const;

function Toast({ item }: { item: ToastItem }) {
  const dismiss = useToastStore((s) => s.dismiss);
  useEffect(() => {
    const t = setTimeout(() => dismiss(item.id), DURATION_MS[item.kind]);
    return () => clearTimeout(t);
  }, [item.id, item.kind, dismiss]);
  const { Icon, cls } = STYLE[item.kind];
  return (
    <div
      role={item.kind === "error" ? "alert" : "status"}
      className={cn(
        "pointer-events-auto flex items-start gap-2.5 rounded-[var(--radius-btn)] border bg-surface-2/95 px-3.5 py-3 text-meta shadow-lg backdrop-blur",
        cls,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1 break-words text-snow">{item.message}</p>
      <button
        type="button"
        onClick={() => dismiss(item.id)}
        aria-label="Dismiss notification"
        className="shrink-0 text-faint transition-colors hover:text-snow"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

export function ToastViewport() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-20 z-[100] flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-96"
    >
      {toasts.map((t) => (
        <Toast key={t.id} item={t} />
      ))}
    </div>
  );
}
