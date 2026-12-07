
"use client";


import { useState, useEffect, useSyncExternalStore, Suspense } from "react";
import { usePathname, useRouter } from "next/navigation";
import posthog from "posthog-js";
import { ChevronDown } from "lucide-react";
import { AskName } from "@/components/name";
import { ShareGreeting } from "@/components/share";
import { FestiveOverlay } from "@/components/christmas";
import { Button } from "@/components/ui/button";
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
    return localStorage.getItem("name") ?? "";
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
            parts.append(f'<span style="color:{color}">o</span>')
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
        <Suspense fallback={<p>
            Loading
        </p>}>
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
        let cancelled = false;

        loadTreeFromPython()
            .then((result) => {
                if (!cancelled) {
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
    }, []);

    function handleNameSubmit(submittedName: string) {
        localStorage.setItem("name", submittedName);
        posthog.capture("name_submitted");
        notifyNameChange();
        const slug = encodeGreetingSlug(submittedName);
        router.push(`/${slug}`);
    }

    function handleResetName() {
        localStorage.removeItem("name");
        posthog.capture("name_reset");
        notifyNameChange();
        router.push("/");
    }

    if (name === undefined) {
        return <main className="flex-1 bg-black" />;
    }

    if (!name) {
        return (
            <main className="flex-1 bg-black">
                <AskName open={true} onSubmit={handleNameSubmit} />
            </main>
        );
    }

    return (
        <main className="flex-1 w-full flex flex-col md:flex-row items-center md:justify-center md:gap-16 md:p-8 bg-black">
            <FestiveOverlay key="festive-overlay" />

            <section className="relative min-h-[100svh] w-full flex flex-col items-center justify-center px-4 pt-6 pb-20 md:static md:min-h-0 md:w-auto md:p-0 shrink-0">
                {error && (
                    <pre className="w-full max-w-2xl overflow-auto whitespace-pre-wrap rounded-lg bg-red-500/10 p-4 text-sm text-red-500">
                        {error}
                    </pre>
                )}
                {output && (
                    <iframe
                        title="Python Rich output"
                        sandbox=""
                        srcDoc={`
                            <style>
                                html, body {
                                    background: transparent !important;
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
                                    font-size: min(4.8vh, 5.5vw) !important;
                                    line-height: 1.15 !important;
                                    margin: 0 !important;
                                }
                            </style>
                            ${output}
                        `}
                        className="w-[78vw] h-[58svh] min-h-[320px] md:w-[44vw] md:max-w-[520px] md:h-[62vh] md:min-h-[380px] rounded-lg bg-transparent pointer-events-none"
                    />
                )}
                <div
                    aria-hidden="true"
                    className="md:hidden absolute bottom-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-zinc-300 animate-bounce pointer-events-none"
                >
                    <span className="text-lg font-medium tracking-wide whitespace-nowrap">
                        Scroll for message
                    </span>
                    <ChevronDown className="size-6" />
                </div>
            </section>

            <section className="min-h-[55svh] w-full flex flex-col items-center justify-center md:items-start md:min-h-0 md:w-auto gap-4 text-center md:text-left max-w-xl px-6 py-12 pb-28 md:p-0">
                <h1
                    className="text-5xl md:text-7xl font-bold leading-tight"
                    style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
                >
                    Merry Christmas, {name}
                </h1>
                {from && (
                    <p
                        className="text-3xl md:text-5xl font-bold text-zinc-300"
                        style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
                    >
                        {signOff || "From"} {from}
                    </p>
                )}
            </section>

            <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 origin-bottom-right scale-80 md:bottom-6 md:right-6 md:scale-100">
                <ShareGreeting defaultFrom={storedName || name} />
                <Button
                    variant="outline"
                    onClick={handleResetName}
                    className="cursor-pointer"
                >
                    Reset Name
                </Button>
            </div>
        </main>
    );
}
