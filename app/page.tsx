
"use client";


import { useRef, useState, useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { PyodideInterface } from "pyodide";
import { AskName } from "@/components/name";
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

const PYODIDE_URL =
    "https://cdn.jsdelivr.net/pyodide/v0.29.3/full/";

const PYTHON_CODE = `
import random
from rich.console import Console
from rich.text import Text

console = Console(
    record=True,
    force_terminal=True,
    color_system="truecolor",
    width=27
)

bauble_colors = ["red", "blue", "yellow"]

for i in range(1, 14):
    if i == 1:
        console.print(" " * 12 + "★", style="bold yellow")

    row = Text(" " * (13 - i))

    for o in range(2 * i - 1):
        if random.random() < 0.25:
            color = random.choice(bauble_colors)
            row.append("o", style=color)
        else:
            row.append("*", style="green")

    if i != 1:
        console.print(row)

for _ in range(3):
    stump = Text(" " * 7)
    stump.append("*" * 11, style="bold #8B4513")
    console.print(stump)

console.export_html(inline_styles=True)
`;

export default function TreePage() {
    const router = useRouter();
    const pathname = usePathname();
    const pyodideRef = useRef<PyodideInterface | null>(null);
    const [output, setOutput] = useState("");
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

    useEffect(() => {
        if (!hasUrlGreeting && storedName) {
            const slug = encodeGreetingSlug(storedName);
            router.replace(`/${slug}`);
        }
    }, [hasUrlGreeting, storedName, router]);

    useEffect(() => {
        let cancelled = false;

        async function runPython() {
            try {
                if (!pyodideRef.current) {
                    const { loadPyodide } = await import(
                        /* webpackIgnore: true */
                        "https://cdn.jsdelivr.net/pyodide/v0.29.3/full/pyodide.mjs"
                    );

                    const pyodide = await loadPyodide({
                        indexURL: PYODIDE_URL,
                    });

                    await pyodide.loadPackage("micropip");

                    await pyodide.runPythonAsync(`import micropip
await micropip.install("rich")
`);

                    pyodideRef.current = pyodide;
                }

                const result =
                    await pyodideRef.current?.runPythonAsync(PYTHON_CODE);

                if (!cancelled) {
                    setOutput(String(result));
                }
            } catch (err) {
                console.error("Python execution failed:", err);

                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : String(err)
                    );
                }
            }
        }

        runPython();

        return () => {
            cancelled = true;
        };
    }, []);

    function handleNameSubmit(submittedName: string) {
        localStorage.setItem("name", submittedName);
        notifyNameChange();
        const slug = encodeGreetingSlug(submittedName);
        router.push(`/${slug}`);
    }

    function handleResetName() {
        localStorage.removeItem("name");
        notifyNameChange();
        router.push("/");
    }

    if (name === undefined) {
        return <main className="min-h-screen bg-black" />;
    }

    if (!name) {
        return (
            <main className="min-h-screen bg-black">
                <AskName open={true} onSubmit={handleNameSubmit} />
            </main>
        );
    }

    return (
        <main className="min-h-screen w-full flex flex-col md:flex-row items-center justify-center gap-8 md:gap-16 p-8 bg-black">
            <FestiveOverlay key="festive-overlay" />

            <div className="flex flex-col items-center justify-center shrink-0">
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
                        className="w-[90vw] max-w-[760px] h-[82vh] min-h-[520px] rounded-lg bg-transparent"
                    />
                )}
            </div>

            <h1
                className="text-5xl md:text-7xl font-bold text-center md:text-left leading-tight max-w-xl"
                style={{ fontFamily: '"Comic Sans MS", "Comic Sans", cursive' }}
            >
                Merry Christmas, {name}
            </h1>

            <Button
                variant="outline"
                onClick={handleResetName}
                className="fixed bottom-6 right-6 z-50"
            >
                Reset Name
            </Button>
        </main>
    );
}
