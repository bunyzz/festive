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
      <footer className="relative z-40 w-full border-t border-white/10 bg-black/80 px-6 py-4 pb-[calc(4.75rem+env(safe-area-inset-bottom))] desktop:pb-4">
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
          className="max-w-[min(86vw,22rem)] rounded-2xl border border-white/10 bg-zinc-950/95 p-6 shadow-[0_0_70px_-15px_rgba(255,217,138,0.22)] ring-0 backdrop-blur-xl desktop:max-w-xl desktop:rounded-3xl desktop:p-9"
          style={{
            fontFamily:
              '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl desktop:rounded-3xl"
          >
            <div className="absolute inset-x-0 top-0 h-24 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,217,138,0.14),transparent_75%)] desktop:h-32" />
          </div>

          <form onSubmit={handleSubmit} className="relative grid gap-4 desktop:gap-6">
            <DialogHeader className="gap-1.5 pr-10 desktop:gap-2">
              <DialogTitle
                className="text-[1.8rem] font-bold tracking-tight text-white desktop:text-4xl"
                style={{
                  fontFamily:
                    '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive',
                }}
              >
                {feedbackType === "bug" ? "Report a bug" : "Share a suggestion"}
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-zinc-400 desktop:text-lg">
                Let us know about an issue or an idea for the site. Submitting
                opens your email app addressed to {FEEDBACK_EMAIL}.
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="gap-3.5 desktop:gap-5">
              <fieldset className="grid gap-2 desktop:gap-2.5">
                <legend className="text-sm font-medium text-zinc-300 desktop:text-lg">
                  Type
                </legend>
                <div className="grid grid-cols-2 gap-2.5 desktop:gap-3">
                  <button
                    type="button"
                    aria-pressed={feedbackType === "bug"}
                    onClick={() => setFeedbackType("bug")}
                    className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 desktop:gap-2 desktop:rounded-2xl desktop:px-4 desktop:py-3 desktop:text-lg ${
                      feedbackType === "bug"
                        ? "border-amber-200/60 bg-white/10 text-white"
                        : "border-white/15 bg-white/[0.03] text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200"
                    }`}
                  >
                    <Bug className="size-4 shrink-0 desktop:size-5" aria-hidden="true" />
                    <span>Bug report</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={feedbackType === "suggestion"}
                    onClick={() => setFeedbackType("suggestion")}
                    className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 desktop:gap-2 desktop:rounded-2xl desktop:px-4 desktop:py-3 desktop:text-lg ${
                      feedbackType === "suggestion"
                        ? "border-amber-200/60 bg-white/10 text-white"
                        : "border-white/15 bg-white/[0.03] text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200"
                    }`}
                  >
                    <Lightbulb className="size-4 shrink-0 desktop:size-5" aria-hidden="true" />
                    <span>Suggestion</span>
                  </button>
                </div>
              </fieldset>

              <Field className="gap-2 desktop:gap-2.5">
                <Label
                  htmlFor="feedback-summary"
                  className="text-sm font-medium text-zinc-300 desktop:text-lg"
                >
                  Short summary{" "}
                  <span className="text-xs font-normal text-zinc-400 desktop:text-sm">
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
                  className="h-11 rounded-xl border-white/15 bg-white/[0.04] px-4 text-base text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:h-14 desktop:rounded-2xl desktop:px-5 desktop:text-xl dark:bg-white/[0.04]"
                />
              </Field>

              <Field className="gap-2 desktop:gap-2.5">
                <Label
                  htmlFor="feedback-message"
                  className="text-sm font-medium text-zinc-300 desktop:text-lg"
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
                  className="w-full resize-y rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-base text-white placeholder:text-zinc-500 transition-all outline-none focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:rounded-2xl desktop:px-5 desktop:py-3.5 desktop:text-xl"
                />
                {feedbackType === "bug" && (
                  <p className="text-xs text-zinc-400 desktop:text-sm">
                    Your browser details (user agent, viewport, and current page
                    URL) will be included automatically to help debug the issue.
                  </p>
                )}
              </Field>
            </FieldGroup>

            <Button
              type="submit"
              disabled={!message.trim()}
              className="min-h-11 h-11 w-full cursor-pointer rounded-xl bg-white text-base font-bold text-black transition-all hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 desktop:h-14 desktop:rounded-2xl desktop:text-xl"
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
