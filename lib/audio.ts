"use client";

export type AudioStatus = "idle" | "playing" | "paused" | "blocked" | "error";

export interface AudioSnapshot {
  status: AudioStatus;
  isPlaying: boolean;
  isMutedByUser: boolean;
  hasError: boolean;
}

const AUDIO_SRC = "/audio.mp3";
const AUDIO_MUTED_STORAGE_KEY = "treegreeting:audio-muted";
const DEFAULT_VOLUME = 0.5;

const SERVER_SNAPSHOT: AudioSnapshot = {
  status: "idle",
  isPlaying: false,
  isMutedByUser: false,
  hasError: false,
};

let audioElement: HTMLAudioElement | null = null;
let preferenceLoaded = false;
let playRequestId = 0;
let pendingPlayPromise: Promise<boolean> | null = null;
let snapshot: AudioSnapshot = { ...SERVER_SNAPSHOT };

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function updateSnapshot(next: AudioSnapshot) {
  if (
    snapshot.status === next.status &&
    snapshot.isPlaying === next.isPlaying &&
    snapshot.isMutedByUser === next.isMutedByUser &&
    snapshot.hasError === next.hasError
  ) {
    return;
  }
  snapshot = next;
  notify();
}

function readMutedPreference(): boolean {
  try {
    return window.localStorage.getItem(AUDIO_MUTED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function writeMutedPreference(muted: boolean) {
  try {
    window.localStorage.setItem(
      AUDIO_MUTED_STORAGE_KEY,
      muted ? "true" : "false"
    );
  } catch {
    // Ignore storage failures in restricted browser modes
  }
}

function ensurePreferenceLoaded() {
  if (typeof window === "undefined" || preferenceLoaded) return;
  preferenceLoaded = true;
  if (readMutedPreference()) {
    snapshot = {
      status: "paused",
      isPlaying: false,
      isMutedByUser: true,
      hasError: false,
    };
  }
}

function ensureAudioElement(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (audioElement) return audioElement;

  const el = new Audio(AUDIO_SRC);
  el.loop = true;
  el.preload = "auto";
  el.volume = DEFAULT_VOLUME;

  el.addEventListener("playing", () => {
    updateSnapshot({
      status: "playing",
      isPlaying: true,
      isMutedByUser: false,
      hasError: false,
    });
  });

  el.addEventListener("pause", () => {
    if (el.ended) return;
    if (snapshot.status === "blocked" || snapshot.status === "error") return;
    updateSnapshot({
      status: "paused",
      isPlaying: false,
      isMutedByUser: snapshot.isMutedByUser,
      hasError: false,
    });
  });

  el.addEventListener("error", () => {
    pendingPlayPromise = null;
    updateSnapshot({
      status: "error",
      isPlaying: false,
      isMutedByUser: snapshot.isMutedByUser,
      hasError: true,
    });
  });

  audioElement = el;
  return el;
}

export function subscribeAudio(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAudioSnapshot(): AudioSnapshot {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }
  ensurePreferenceLoaded();
  return snapshot;
}

export function getAudioServerSnapshot(): AudioSnapshot {
  return SERVER_SNAPSHOT;
}

function handlePlayError(err: unknown, reqId: number): boolean {
  if (reqId !== playRequestId) {
    return false;
  }

  const errName = err instanceof Error ? err.name : "";
  if (errName === "NotAllowedError") {
    updateSnapshot({
      status: "blocked",
      isPlaying: false,
      isMutedByUser: false,
      hasError: false,
    });
    return false;
  }

  if (errName === "AbortError") {
    return false;
  }

  updateSnapshot({
    status: "error",
    isPlaying: false,
    isMutedByUser: false,
    hasError: true,
  });
  return false;
}

export function playAudio(options?: {
  fromUserGesture?: boolean;
}): Promise<boolean> {
  if (typeof window === "undefined") {
    return Promise.resolve(false);
  }

  ensurePreferenceLoaded();
  const fromUserGesture = options?.fromUserGesture ?? false;

  if (!fromUserGesture && snapshot.isMutedByUser) {
    return Promise.resolve(false);
  }

  if (fromUserGesture) {
    writeMutedPreference(false);
    if (snapshot.isMutedByUser) {
      updateSnapshot({
        ...snapshot,
        isMutedByUser: false,
      });
    }
  }

  const el = ensureAudioElement();
  if (!el) {
    return Promise.resolve(false);
  }

  if (!el.paused && !el.ended) {
    updateSnapshot({
      status: "playing",
      isPlaying: true,
      isMutedByUser: false,
      hasError: false,
    });
    return Promise.resolve(true);
  }

  if (pendingPlayPromise) {
    return pendingPlayPromise;
  }

  if (el.error) {
    el.load();
  }

  const reqId = ++playRequestId;
  let playResult: Promise<void> | undefined;

  try {
    playResult = el.play();
  } catch (err) {
    return Promise.resolve(handlePlayError(err, reqId));
  }

  if (playResult === undefined) {
    updateSnapshot({
      status: "playing",
      isPlaying: true,
      isMutedByUser: false,
      hasError: false,
    });
    return Promise.resolve(true);
  }

  const promise = playResult
    .then(
      () => {
        if (reqId !== playRequestId) {
          if (!el.paused) {
            el.pause();
          }
          return false;
        }

        updateSnapshot({
          status: "playing",
          isPlaying: true,
          isMutedByUser: false,
          hasError: false,
        });
        return true;
      },
      (err: unknown) => handlePlayError(err, reqId)
    )
    .finally(() => {
      if (pendingPlayPromise === promise) {
        pendingPlayPromise = null;
      }
    });

  pendingPlayPromise = promise;
  return promise;
}

export function pauseAudio(options?: { byUser?: boolean }): void {
  if (typeof window === "undefined") return;

  ensurePreferenceLoaded();
  playRequestId += 1;
  pendingPlayPromise = null;

  const byUser = options?.byUser ?? false;
  const mutedByUser = byUser ? true : snapshot.isMutedByUser;
  if (byUser) {
    writeMutedPreference(true);
  }

  if (audioElement && !audioElement.paused) {
    audioElement.pause();
  }

  updateSnapshot({
    status: "paused",
    isPlaying: false,
    isMutedByUser: mutedByUser,
    hasError: false,
  });
}

export function startAudioIfAllowed(): Promise<boolean> {
  return playAudio({ fromUserGesture: false });
}

export function toggleAudio(): Promise<boolean> {
  if (typeof window === "undefined") {
    return Promise.resolve(false);
  }

  ensurePreferenceLoaded();
  const isCurrentlyActive =
    snapshot.isPlaying || Boolean(audioElement && !audioElement.paused);

  if (isCurrentlyActive) {
    pauseAudio({ byUser: true });
    return Promise.resolve(false);
  }

  return playAudio({ fromUserGesture: true });
}
