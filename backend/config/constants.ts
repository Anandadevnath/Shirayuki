/**
 * Backend tunables shared by services, jobs and tests. Kept in one place so the
 * completion threshold, queue caps and lease windows can't drift between the
 * write path, the sync queue and the tests that pin their behavior.
 *
 * Leaf module: no imports — safe to import from `node --test`.
 */

/** Queue / retry policy. */
export const SYNC = {
  /** Max jobs claimed in one cron drain (bounded concurrency). */
  DRAIN_BATCH: 10,
  /** Max attempts before a job is permanently failed. */
  MAX_ATTEMPTS: 5,
  /** How long a claim lease is valid before another worker may reclaim. */
  LEASE_MS: 60_000,
  /** Base backoff for the first retry. */
  BASE_BACKOFF_MS: 30_000,
  /** Backoff cap. */
  MAX_BACKOFF_MS: 60 * 60 * 1000,
  /** Lease sweep interval (cron drains also run the abandoned-lease sweep). */
  SWEEP_LIMIT: 50,
} as const;

/** Watch-tracking rules. */
export const TRACKING = {
  /** Default completion threshold (%) — overridden per user in UserSettings. */
  DEFAULT_COMPLETION_THRESHOLD: 80,
  /** Only persist progress once past this many seconds (avoids no-op writes). */
  MIN_PERSIST_SECONDS: 5,
  /** Player cadence (ms) the client POSTs progress on — matches the local 5s save. */
  PROGRESS_POST_INTERVAL_MS: 5_000,
} as const;

/** AniList identity-matching thresholds. */
export const ANILIST_MATCH = {
  /** Auto-verify only at or above this confidence, and only when unambiguous. */
  HIGH_CONFIDENCE: 0.85,
  /** Minimum score for a candidate to be worth surfacing for confirmation. */
  CANDIDATE_MIN: 0.45,
  /** Year tolerance when comparing a provider title to an AniList entry. */
  YEAR_TOLERANCE: 1,
} as const;

/** Import limits. */
export const IMPORT = {
  /** Max upload bytes. */
  MAX_BYTES: 5 * 1024 * 1024,
  /** Preview token lifetime (ms). */
  TOKEN_TTL_MS: 10 * 60 * 1000,
} as const;
