type HlsErrorType = "networkError" | "mediaError" | "otherError" | string;

type RecoveryAction =
  | { kind: "network" }
  | { kind: "media" }
  | { kind: "exhausted" };

export interface RecoveryState {
  network: number;
  media: number;
}

export const initialRecovery: RecoveryState = { network: 0, media: 0 };

export const MAX_NETWORK_RECOVERIES = 2;
export const MAX_MEDIA_RECOVERIES = 1;

export function nextRecovery(
  state: RecoveryState,
  type: HlsErrorType,
): { action: RecoveryAction; state: RecoveryState } {
  if (type === "networkError") {
    if (state.network < MAX_NETWORK_RECOVERIES) {
      return { action: { kind: "network" }, state: { ...state, network: state.network + 1 } };
    }
    return { action: { kind: "exhausted" }, state };
  }
  if (type === "mediaError") {
    if (state.media < MAX_MEDIA_RECOVERIES) {
      return { action: { kind: "media" }, state: { ...state, media: state.media + 1 } };
    }
    return { action: { kind: "exhausted" }, state };
  }
  return { action: { kind: "exhausted" }, state };
}
