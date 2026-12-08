
"use client";


import { useState, useEffect, useSyncExternalStore, Suspense } from "react";
import { usePathname, useRouter } from "next/navigation";
import posthog from "posthog-js";
import { ChevronDown } from "lucide-react";
import { AskName } from "@/components/name";
import { AudioPlayer } from "@/components/audio-player";
import { ShareGreeting } from "@/components/share";
import { FestiveOverlay } from "@/components/christmas";
import { Button } from "@/components/ui/button";
import { pauseAudio, startAudioIfAllowed } from "@/lib/audio";
import { decodeGreetingSlug, encodeGreetingSlug } from "@/lib/greeting";

const nameListeners = new Set<() => void>();

function subscribeName(callback: () => void) {
    nameListeners.add(callback);
    window.addEventListener("storage", callback);
    return () => {
        nameListeners.delete(callback);
        window.removeEventListener("storage", callback);
    };
}

function notifyNameChange() {
    nameListeners.forEach((listener) => listener());
}

function getNameSnapshot(): string {
    try {
        return localStorage.getItem("name") ?? "";
    } catch {
        return "";
    }
}

function getNameServerSnapshot(): string | undefined {
    return undefined;
}

const MICROPYTHON_WASM_URL =
    "https://cdn.jsdelivr.net/npm/@micropython/micropython-webassembly-pyscript@1.29.0-6/micropython.wasm";

const PYTHON_CODE = `
import random

bauble_colors = {
    "red": "#ef4444",
    "blue": "#3b82f6",
    "yellow": "#facc15",
}
color_names = list(bauble_colors.keys())

lines = []

for i in range(1, 14):
    if i == 1:
        lines.append(" " * 12 + '<span style="color:#facc15;font-weight:bold">★</span>')
        continue

    parts = [" " * (13 - i)]
    for _ in range(2 * i - 1):
        if random.random() < 0.25:
            color = bauble_colors[random.choice(color_names)]
            dur = 3.2 + random.random() * 3.6
            delay = -random.random() * 6.8
            parts.append(
                f'<span class="bauble" style="color:{color};--dur:{dur:.2f}s;--delay:{delay:.2f}s">o</span>'
            )
        else:
            parts.append('<span style="color:#22c55e">*</span>')
    lines.append("".join(parts))

for _ in range(3):
    lines.append(" " * 7 + '<span style="color:#8B4513;font-weight:bold">' + "*" * 11 + "</span>")

tree_html = '<pre style="font-family:Menlo,Consolas,monospace"><code>' + "\\n".join(lines) + "</code></pre>"
`;

let cachedTreeOutput: string | null = null;
let treePromise: Promise<string> | null = null;

function loadTreeFromPython(): Promise<string> {
    if (cachedTreeOutput !== null) {
        return Promise.resolve(cachedTreeOutput);
    }

    if (!treePromise) {
        treePromise = (async () => {
            const { loadMicroPython } = (await import(
                /* webpackIgnore: true */
                // @ts-expect-error Remote ESM module loaded at runtime from CDN
                "https://cdn.jsdelivr.net/npm/@micropython/micropython-webassembly-pyscript@1.29.0-6/micropython.mjs"
            )) as {
                loadMicroPython: (options?: { url?: string }) => Promise<{
                    runPython: (code: string) => unknown;
                    globals: {
                        get: (key: string) => unknown;
                    };
                }>;
            };

            const mpy = await loadMicroPython({
                url: MICROPYTHON_WASM_URL,
            });

            mpy.runPython(PYTHON_CODE);
            const result = String(mpy.globals.get("tree_html") ?? "");
            cachedTreeOutput = result;
            return result;
        })().catch((err) => {
            treePromise = null;
            throw err;
        });
    }

    return treePromise;
}
export default function TreePage() {
    return (
        <Suspense
            fallback={
                <main
                    id="main-content"
                    className="flex-1 flex items-center justify-center bg-black text-zinc-300"
                    role="status"
                    aria-live="polite"
                >
                    <p className="text-lg">Loading your Christmas tree...</p>
                </main>
            }
        >
            <TreeContent />
        </Suspense>
    );
}

function TreeContent() {
    const router = useRouter();
    const pathname = usePathname();
    const [output, setOutput] = useState(() => cachedTreeOutput ?? "");
    const [error, setError] = useState("");
    const storedName = useSyncExternalStore(
        subscribeName,
        getNameSnapshot,
        getNameServerSnapshot
    );

    const pathSlug = pathname.replace(/^\/+/, "");
    const decodedFromUrl = decodeGreetingSlug(pathSlug);
    const hasUrlGreeting = Boolean(decodedFromUrl);
    const name = decodedFromUrl?.name ?? storedName;
    const from = decodedFromUrl?.from ?? "";
    const signOff = decodedFromUrl?.signOff ?? "";

    useEffect(() => {
        if (!hasUrlGreeting && storedName) {
            const slug = encodeGreetingSlug(storedName);
            router.replace(`/${slug}`);
        }
    }, [hasUrlGreeting, storedName, router]);

    useEffect(() => {
        if (name === "") {
            pauseAudio();
        }
    }, [name]);

    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        let cancelled = false;

        loadTreeFromPython()
            .then((result) => {
                if (!cancelled) {
                    setError("");
                    setOutput(result);
                }
            })
            .catch((err) => {
                console.error("Python execution failed:", err);
                if (!cancelled) {
                    setError(
                        err instanceof Error ? err.message : String(err)
                    );
                }
            });

        return () => {
            cancelled = true;
        };
    }, [retryCount]);

    function handleRetryTree() {
        setError("");
        setRetryCount((count) => count + 1);
    }

    function handleNameSubmit(submittedName: string) {
        try {
            localStorage.setItem("name", submittedName);
        } catch {
            // Ignore storage failures in restricted browser modes
        }
        posthog.capture("name_submitted");
        notifyNameChange();
        void startAudioIfAllowed();
        const slug = encodeGreetingSlug(submittedName);
        router.push(`/${slug}`);
    }

    function handleResetName() {
        try {
            localStorage.removeItem("name");
        } catch {
            // Ignore storage failures in restricted browser modes
        }
        posthog.capture("name_reset");
        pauseAudio();
        notifyNameChange();
        router.push("/");
    }

    function handleScrollToMessage() {
        const target = document.getElementById("greeting-message");
        if (!target) return;
        const prefersReducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;
        target.scrollIntoView({
            behavior: prefersReducedMotion ? "auto" : "smooth",
            block: "start",
        });
    }

    if (name === undefined) {
        return <main id="main-content" className="flex-1 bg-black" />;
    }

    if (!name) {
        return (
            <main id="main-content" className="flex-1 bg-black">
                <AskName open={true} onSubmit={handleNameSubmit} />
            </main>
        );
    }

    return (
        <main
            id="main-content"
            className="relative flex-1 w-full flex flex-col desktop:flex-row items-center desktop:justify-center desktop:gap-10 lg:gap-16 desktop:px-8 desktop:py-16 bg-black"
        >
            <FestiveOverlay key="festive-overlay" />
            <AudioPlayer />

            <section
                aria-label="Christmas tree"
                className="relative z-20 min-h-[100svh] [@media(max-height:560px)]:min-h-0 [@media(max-height:560px)]:pt-14 [@media(max-height:560px)]:pb-8 w-full flex flex-col items-center justify-center gap-4 px-4 pt-16 pb-16 desktop:static desktop:min-h-0 desktop:w-auto desktop:p-0 shrink-0"
            >
                {error && (
                    <div
                        role="alert"
                        className="flex w-full max-w-md flex-col items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-center text-sm text-red-300"
                    >
                        <p className="font-semibold text-red-200">
                            Couldn&apos;t load the Christmas tree.
                        </p>
                        <pre className="w-full overflow-auto whitespace-pre-wrap break-words text-xs text-red-300/90">
                            {error}
                        </pre>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleRetryTree}
                            className="min-h-11 cursor-pointer border-red-400/40 bg-red-500/15 px-4 text-red-100 hover:bg-red-500/25"
                        >
                            Try Again
                        </Button>
                    </div>
                )}
                {!output && !error && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="flex w-[min(90vw,480px)] h-[clamp(300px,68svh,480px)] [@media(max-height:560px)]:h-[clamp(180px,54svh,300px)] desktop:w-[min(44vw,520px)] desktop:h-[clamp(340px,62vh,560px)] items-center justify-center text-zinc-400"
                    >
                        <span className="text-base desktop:text-lg">
                            Decorating your tree...
                        </span>
                    </div>
                )}
                {output && (
                    <iframe
                        title="Decorated ASCII Christmas tree"
                        sandbox=""
                        style={{ colorScheme: "dark" }}
                        srcDoc={`
                            <meta name="color-scheme" content="dark" />
                            <style>
                                :root {
                                    color-scheme: dark;
                                }

                                html, body {
                                    background: transparent !important;
                                    background-color: transparent !important;
                                    margin: 0;
                                    padding: 0;
                                    width: 100%;
                                    height: 100%;
                                    overflow: hidden;
                                }

                                body {
                                    display: flex;
                                    justify-content: center;
                                    align-items: center;
                                }

                                pre, code {
                                    font-size: min(5.2vh, 6.1vw) !important;
                                    line-height: 1.15 !important;
                                    margin: 0 !important;
                                }

                                .bauble {
                                    display: inline-block;
                                    position: relative;
                                    animation: bauble-glow var(--dur, 4.5s) ease-in-out var(--delay, 0s) infinite;
                                }

                                .bauble::before {
                                    content: "";
                                    display: inline-block;
                                    width: 0.82ch;
                                    height: 0.96ex;
                                    margin-right: -0.82ch;
                                    vertical-align: baseline;
                                    border-radius: 50%;
                                    background: radial-gradient(
                                        circle at 38% 35%,
                                        rgba(255, 255, 255, 0.75) 0%,
                                        currentColor 45%,
                                        currentColor 100%
                                    );
                                    box-shadow: 0 0 0.22em currentColor, 0 0 0.55em currentColor;
                                    transform: translateX(0.09ch) translateY(-0.02ex) scale(0.7);
                                    opacity: 0;
                                    will-change: opacity, transform;
                                    animation: bauble-fill var(--dur, 4.5s) ease-in-out var(--delay, 0s) infinite;
                                }

                                @keyframes bauble-fill {
                                    0%, 80%, 100% {
                                        opacity: 0;
                                        transform: translateX(0.09ch) translateY(-0.02ex) scale(0.7);
                                    }
                                    86% {
                                        opacity: 1;
                                        transform: translateX(0.09ch) translateY(-0.02ex) scale(1.08);
                                    }
                                    91% {
                                        opacity: 0.95;
                                        transform: translateX(0.09ch) translateY(-0.02ex) scale(1);
                                    }
                                    96% {
                                        opacity: 0;
                                        transform: translateX(0.09ch) translateY(-0.02ex) scale(0.78);
                                    }
                                }

                                @keyframes bauble-glow {
                                    0%, 80%, 100% {
                                        text-shadow: none;
                                        filter: brightness(1);
                                    }
                                    86% {
                                        text-shadow: 0 0 0.28em currentColor, 0 0 0.65em currentColor;
                                        filter: brightness(1.3);
                                    }
                                    91% {
                                        text-shadow: 0 0 0.18em currentColor;
                                        filter: brightness(1.15);
                                    }
                                    96% {
                                        text-shadow: none;
                                        filter: brightness(1);
                                    }
                                }

                                @media (prefers-reduced-motion: reduce) {
                                    .bauble,
                                    .bauble::before {
                                        animation: none;
                                    }
                                }
                            </style>
                            ${output}
                        `}
                        className="w-[min(90vw,480px)] h-[clamp(300px,68svh,480px)] [@media(max-height:560px)]:h-[clamp(180px,54svh,300px)] desktop:w-[min(44vw,520px)] desktop:h-[clamp(340px,62vh,560px)] rounded-lg bg-transparent pointer-events-none"
                    />
                )}
                <button
                    type="button"
                    onClick={handleScrollToMessage}
                    className="desktop:hidden mt-2 inline-flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-4 py-2 text-zinc-200 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60"
                >
                    <span className="text-base font-medium tracking-wide whitespace-nowrap">
                        Scroll for message
                    </span> 
                    <ChevronDown className="size-5" aria-hidden="true" />
                </button>
            </section>

            <section
                id="greeting-message"
                aria-label="Greeting message"
                className="relative z-20 min-h-[55svh] [@media(max-height:560px)]:min-h-[45svh] w-full flex flex-col items-center justify-center desktop:items-start desktop:min-h-0 desktop:min-w-0 desktop:flex-1 gap-4 text-center desktop:text-left max-w-xl px-6 py-12 desktop:p-0"
            >
                <h1
                    className="max-w-full break-words [overflow-wrap:anywhere] text-4xl sm:text-5xl desktop:text-5xl lg:text-7xl font-bold leading-tight"
                    style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
                >
                    Merry Christmas, {name}
                </h1>
                {from && (
                    <p
                        className="max-w-full break-words [overflow-wrap:anywhere] text-2xl sm:text-3xl desktop:text-3xl lg:text-5xl font-bold text-zinc-300"
                        style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
                    >
                        {signOff || "From"} {from}
                    </p>
                )}

                <div
                    role="region"
                    aria-label="Greeting actions"
                    className="mt-4 flex flex-wrap items-center justify-center gap-3 desktop:mt-6 desktop:justify-start"
                >
                    <ShareGreeting defaultFrom={storedName || name} />
                    <Button
                        variant="outline"
                        onClick={handleResetName}
                        className="min-h-11 cursor-pointer border-white/20 bg-zinc-950/85 px-4 text-sm font-semibold text-white hover:bg-zinc-900"
                    >
                        Reset Name
                    </Button>
                </div>
            </section>
        </main>
    );
}
