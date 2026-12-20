"use client";

import { useEffect } from "react";
import { create } from "zustand";

export type ToastKind = "success" | "error" | "info";

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastState {
  toasts: ToastItem[];
  dismiss: (id: number) => void;
}

const MAX_VISIBLE = 4;
let nextId = 1;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

function push(kind: ToastKind, message: string) {
  if (!message) return;
  useToastStore.setState((s) => {
    if (s.toasts.some((t) => t.kind === kind && t.message === message)) return s;
    return { toasts: [...s.toasts, { id: nextId++, kind, message }].slice(-MAX_VISIBLE) };
  });
}

export const toast = {
  success: (message: string) => push("success", message),
  error: (message: string) => push("error", message),
  info: (message: string) => push("info", message),
};

export function useToastOn(message: string | null | undefined, kind: ToastKind) {
  useEffect(() => {
    if (message) push(kind, message);
  }, [message, kind]);
}
