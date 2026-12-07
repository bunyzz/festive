"use client"

import { useState, type FormEvent } from "react"
import { Bug, Lightbulb, Send } from "lucide-react"
import posthog from "posthog-js"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type FeedbackType = "bug" | "suggestion"

const FEEDBACK_EMAIL = "hello@bunyzz.dev"

function getBrowserInfo(): string {
  const lines = [
    `Page: ${window.location.href}`,
    `User Agent: ${navigator.userAgent}`,
    `Language: ${navigator.language}`,
    `Viewport: ${window.innerWidth}x${window.innerHeight}`,
    `Screen: ${window.screen.width}x${window.screen.height} (DPR ${window.devicePixelRatio})`,
  ]
  return lines.join("\n")
}

export function Footer() {
  const [open, setOpen] = useState(false)
  const [feedbackType, setFeedbackType] = useState<FeedbackType>("bug")
  const [summary, setSummary] = useState("")
  const [message, setMessage] = useState("")

  function handleOpen() {
    setOpen(true)
    posthog.capture("feedback_dialog_opened")
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmedMessage = message.trim()
    if (!trimmedMessage) return

    const trimmedSummary = summary.trim()
    const prefix = feedbackType === "bug" ? "Bug Report" : "Suggestion"
    const subject = trimmedSummary
      ? `[${prefix}] ${trimmedSummary}`
      : `Tree Greeting — ${prefix}`

    const bodyParts = [trimmedMessage]
    if (feedbackType === "bug") {
      bodyParts.push("", "---", "Browser Info:", getBrowserInfo())
    }

    const mailtoUrl = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyParts.join("\n"))}`

    posthog.capture("feedback_submitted", { type: feedbackType })
    window.location.href = mailtoUrl
    setSummary("")
    setMessage("")
    setOpen(false)
  }

  return (
    <>
      <footer className="relative z-20 w-full border-t border-white/10 bg-black px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-center">
          <button
            type="button"
            onClick={handleOpen}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 text-sm text-zinc-300 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60"
          >
            <Bug className="size-4" aria-hidden="true" />
            <span>Report a bug / Suggestion</span>
          </button>
        </div>
      </footer>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-w-[min(90vw,25rem)] rounded-2xl border border-white/15 bg-zinc-950/95 p-6 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.9),0_0_60px_-18px_rgba(255,217,138,0.22)] ring-0 backdrop-blur-xl desktop:max-w-xl desktop:rounded-3xl desktop:p-8"
          style={{
            fontFamily:
              '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl desktop:rounded-3xl"
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/45 to-transparent" />
            <div className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_80%_65%_at_50%_0%,rgba(255,217,138,0.15),transparent_75%)] desktop:h-40" />
          </div>

          <form onSubmit={handleSubmit} className="relative grid gap-4 desktop:gap-5">
            <DialogHeader className="gap-1.5 pr-10 desktop:gap-2">
              <div
                className={`mb-1 inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 font-sans text-xs font-medium ${
                  feedbackType === "bug"
                    ? "border-rose-300/25 bg-rose-400/10 text-rose-200"
                    : "border-amber-200/25 bg-amber-200/10 text-amber-200"
                }`}
              >
                {feedbackType === "bug" ? (
                  <Bug className="size-3.5" aria-hidden="true" />
                ) : (
                  <Lightbulb className="size-3.5" aria-hidden="true" />
                )}
                <span>{feedbackType === "bug" ? "Issue Report" : "Feature Idea"}</span>
              </div>
              <DialogTitle
                className="text-2xl font-bold tracking-tight text-white desktop:text-4xl"
                style={{
                  fontFamily:
                    '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive',
                }}
              >
                {feedbackType === "bug" ? "Report a bug" : "Share a suggestion"}
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-zinc-400 desktop:text-base">
                Let us know about an issue or an idea for the site. Submitting
                opens your email app addressed to{" "}
                <span className="font-sans text-zinc-300">{FEEDBACK_EMAIL}</span>.
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="gap-4">
              <fieldset className="grid gap-2">
                <legend className="text-sm font-medium text-zinc-200 desktop:text-base">
                  Type
                </legend>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-1 desktop:rounded-2xl">
                  <button
                    type="button"
                    aria-pressed={feedbackType === "bug"}
                    onClick={() => setFeedbackType("bug")}
                    className={`flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 desktop:gap-2 desktop:rounded-xl desktop:py-2.5 desktop:text-base ${
                      feedbackType === "bug"
                        ? "bg-white/12 text-white shadow-sm ring-1 ring-white/15"
                        : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                    }`}
                  >
                    <Bug className="size-4 shrink-0" aria-hidden="true" />
                    <span>Bug report</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={feedbackType === "suggestion"}
                    onClick={() => setFeedbackType("suggestion")}
                    className={`flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 desktop:gap-2 desktop:rounded-xl desktop:py-2.5 desktop:text-base ${
                      feedbackType === "suggestion"
                        ? "bg-white/12 text-white shadow-sm ring-1 ring-white/15"
                        : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                    }`}
                  >
                    <Lightbulb className="size-4 shrink-0" aria-hidden="true" />
                    <span>Suggestion</span>
                  </button>
                </div>
              </fieldset>

              <Field className="gap-2">
                <Label
                  htmlFor="feedback-summary"
                  className="text-sm font-medium text-zinc-200 desktop:text-base"
                >
                  Short summary{" "}
                  <span className="font-sans text-xs font-normal text-zinc-500">
                    (optional)
                  </span>
                </Label>
                <Input
                  id="feedback-summary"
                  placeholder={
                    feedbackType === "bug"
                      ? "e.g. Tree doesn't load on Safari"
                      : "e.g. Add more ornament colors"
                  }
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  autoComplete="off"
                  className="h-11 rounded-xl border-white/15 bg-white/[0.04] px-4 text-base text-white placeholder:text-zinc-500 transition-all hover:border-white/25 hover:bg-white/[0.06] focus-visible:border-amber-200/60 focus-visible:bg-white/[0.08] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:h-12 desktop:rounded-2xl desktop:text-lg dark:bg-white/[0.04]"
                />
              </Field>

              <Field className="gap-2">
                <Label
                  htmlFor="feedback-message"
                  className="text-sm font-medium text-zinc-200 desktop:text-base"
                >
                  {feedbackType === "bug"
                    ? "What went wrong?"
                    : "Your suggestion"}
                </Label>
                <textarea
                  id="feedback-message"
                  rows={4}
                  required
                  placeholder={
                    feedbackType === "bug"
                      ? "Describe the issue and what you were doing when it happened..."
                      : "Tell us your idea for improving the website..."
                  }
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full resize-y rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-base text-white placeholder:text-zinc-500 transition-all outline-none hover:border-white/25 hover:bg-white/[0.06] focus-visible:border-amber-200/60 focus-visible:bg-white/[0.08] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:rounded-2xl desktop:text-lg"
                />
                {feedbackType === "bug" && (
                  <p className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 font-sans text-xs text-zinc-400">
                    Your browser details (user agent, viewport, and page URL)
                    will be attached automatically to help debug the issue.
                  </p>
                )}
              </Field>
            </FieldGroup>

            <Button
              type="submit"
              disabled={!message.trim()}
              className="min-h-11 h-12 w-full cursor-pointer rounded-xl bg-gradient-to-b from-amber-100 to-amber-200 text-base font-bold text-zinc-950 shadow-[0_6px_24px_-6px_rgba(255,217,138,0.45)] transition-all hover:from-white hover:to-amber-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none desktop:h-13 desktop:rounded-2xl desktop:text-lg"
            >
              <Send className="size-4 desktop:size-5" aria-hidden="true" />
              <span>
                {feedbackType === "bug"
                  ? "Send Bug Report"
                  : "Send Suggestion"}
              </span>
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
