"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import posthog from "posthog-js";
import {
  getAudioServerSnapshot,
  getAudioSnapshot,
  startAudioIfAllowed,
  subscribeAudio,
  toggleAudio,
} from "@/lib/audio";

const IGNORED_KEYS = new Set([
  "Tab",
  "Escape",
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "CapsLock",
]);

export function AudioPlayer() {
  const audio = useSyncExternalStore(
    subscribeAudio,
    getAudioSnapshot,
    getAudioServerSnapshot
  );
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const current = getAudioSnapshot();
    if (!current.isMutedByUser && !current.isPlaying) {
      void startAudioIfAllowed();
    }
  }, []);

  useEffect(() => {
    if (audio.status !== "blocked") return;

    const handleFirstGesture = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-audio-control]")) {
        return;
      }
      if (event instanceof KeyboardEvent && IGNORED_KEYS.has(event.key)) {
        return;
      }
      void startAudioIfAllowed();
    };

    window.addEventListener("click", handleFirstGesture, { capture: true });
    window.addEventListener("touchend", handleFirstGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener("keydown", handleFirstGesture, { capture: true });

    return () => {
      window.removeEventListener("click", handleFirstGesture, { capture: true });
      window.removeEventListener("touchend", handleFirstGesture, {
        capture: true,
      });
      window.removeEventListener("keydown", handleFirstGesture, {
        capture: true,
      });
    };
  }, [audio.status]);

  async function handleToggle() {
    const nowPlaying = await toggleAudio();
    posthog.capture("audio_toggled", { playing: nowPlaying });
    if (nowPlaying) {
      setAnnouncement("Christmas music playing.");
    } else if (getAudioSnapshot().hasError) {
      setAnnouncement("Couldn't play Christmas music. Tap to try again.");
    } else {
      setAnnouncement("Christmas music paused.");
    }
  }

  const label = audio.isPlaying
    ? "Music on"
    : audio.hasError
      ? "Retry music"
      : audio.status === "blocked"
        ? "Play music"
        : "Music off";

  const ariaLabel = audio.isPlaying
    ? "Pause Christmas music"
    : audio.hasError
      ? "Retry playing Christmas music"
      : "Play Christmas music";

  const buttonClasses = audio.isPlaying
    ? "border-amber-200/35 bg-zinc-950/90 text-amber-100 shadow-[0_8px_28px_-8px_rgba(0,0,0,0.9),0_0_24px_-10px_rgba(255,217,138,0.45)] hover:border-amber-200/55 hover:bg-zinc-900/95"
    : audio.hasError
      ? "border-red-400/35 bg-zinc-950/90 text-red-200 shadow-[0_8px_28px_-8px_rgba(0,0,0,0.9)] hover:border-red-400/55 hover:bg-zinc-900/95"
      : audio.status === "blocked"
        ? "border-amber-200/25 bg-zinc-950/90 text-zinc-100 shadow-[0_8px_28px_-8px_rgba(0,0,0,0.9)] hover:border-amber-200/45 hover:bg-zinc-900/95 hover:text-white"
        : "border-white/15 bg-zinc-950/85 text-zinc-300 shadow-[0_8px_28px_-8px_rgba(0,0,0,0.9)] hover:border-white/30 hover:bg-zinc-900/95 hover:text-white";

  return (
    <div
      data-audio-control="true"
      className="fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 sm:right-[max(1.25rem,env(safe-area-inset-right))] sm:bottom-[max(1.25rem,env(safe-area-inset-bottom))]"
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={audio.isPlaying}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full border px-2.5 text-sm font-semibold backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 sm:px-4 ${buttonClasses}`}
      >
        {audio.isPlaying ? (
          <Volume2 className="size-5 shrink-0 sm:size-4" aria-hidden="true" />
        ) : (
          <VolumeX className="size-5 shrink-0 sm:size-4" aria-hidden="true" />
        )}
        <span className="hidden whitespace-nowrap sm:inline">{label}</span>
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}
