"use client";

interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
  code?: string;
  disabled?: boolean;
}

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    const text = await res.text();
    const data = text ? (JSON.parse(text) as T & { error?: string; code?: string; disabled?: boolean }) : null;
    return {
      ok: res.ok,
      status: res.status,
      data: data as T,
      error: data?.error,
      code: data?.code,
      disabled: data?.disabled,
    };
  } catch {
    return { ok: false, status: 0, data: null, error: "Network error. Check your connection." };
  }
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

export interface PublicCapabilitiesResponse {
  database: boolean;
  auth: boolean;
  anilist: { configured: boolean };
  myanimelist: { configured: boolean };
  email: boolean;
  cron: boolean;
}

export interface SessionResponse {
  user?: { id?: string; email?: string | null; name?: string | null };
  expires?: string;
}

export type { PublicSettingsDto as PublicSettings } from "@/backend/schemas/serialize";

export interface TrackerStatus {
  configured: boolean;
  connection: {
    provider: string;
    connected: boolean;
    needsReconnect: boolean;
    trackerUsername: string | null;
    lastSyncAt: string | null;
  } | null;
  jobs: { id: string; operation: string; status: string; attempts: number; lastError: string | null }[];
}
