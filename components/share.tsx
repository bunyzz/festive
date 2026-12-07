"use client"

import { useState, type FormEvent } from "react"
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
import { encodeGreetingSlug, GREETING_SIGNOFFS } from "@/lib/greeting"

type ShareGreetingProps = {
  defaultFrom: string
}

export function ShareGreeting({ defaultFrom }: ShareGreetingProps) {
  const [open, setOpen] = useState(false)
  const [toName, setToName] = useState("")
  const [fromName, setFromName] = useState(defaultFrom)
  const [signOff, setSignOff] = useState<string>(GREETING_SIGNOFFS[0])
  const [copied, setCopied] = useState(false)

  function handleOpen() {
    setFromName(defaultFrom)
    setCopied(false)
    setOpen(true)
  }

  async function handleCopy(e: FormEvent) {
    e.preventDefault()
    const trimmedTo = toName.trim()
    const trimmedFrom = fromName.trim()
    if (!trimmedTo) return

    const slug = encodeGreetingSlug(trimmedTo, trimmedFrom, signOff)
    const shareUrl = `${window.location.origin}/${slug}`

    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error("Failed to copy share link:", err)
    }
  }

  return (
    <>
      <Button
        onClick={handleOpen}
        className="cursor-pointer bg-white text-black hover:bg-zinc-200"
      >
        Share
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="overflow-hidden rounded-3xl border border-white/10 bg-zinc-950/95 p-9 shadow-[0_0_70px_-15px_rgba(255,217,138,0.22)] ring-0 backdrop-blur-xl sm:max-w-xl"
          style={{ fontFamily: '"Comic Sans MS", "Comic Sans", cursive' }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,217,138,0.14),transparent_75%)]"
          />

          <form onSubmit={handleCopy} className="relative grid gap-6">
            <DialogHeader className="gap-2">
              <DialogTitle
                className="text-4xl font-bold tracking-tight text-white"
                style={{ fontFamily: '"Comic Sans MS", "Comic Sans", cursive' }}
              >
                Share a tree
              </DialogTitle>
              <DialogDescription className="text-lg leading-relaxed text-zinc-400">
                Create a personalized Christmas tree link to send to someone
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="gap-5">
              <Field className="gap-2.5">
                <Label
                  htmlFor="share-to"
                  className="text-lg font-medium text-zinc-300"
                >
                  Who is it for?
                </Label>
                <Input
                  id="share-to"
                  placeholder="e.g. Alex"
                  value={toName}
                  onChange={(e) => {
                    setToName(e.target.value)
                    setCopied(false)
                  }}
                  autoComplete="off"
                  autoFocus
                  className="h-14 rounded-2xl border-white/15 bg-white/[0.04] px-5 text-xl text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:text-xl dark:bg-white/[0.04]"
                />
              </Field>

              <Field className="gap-2.5">
                <Label className="text-lg font-medium text-zinc-300">
                  Greeting style
                </Label>
                <div className="flex flex-wrap gap-2">
                  {GREETING_SIGNOFFS.map((option) => {
                    const selected = signOff === option
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setSignOff(option)
                          setCopied(false)
                        }}
                        className={`cursor-pointer rounded-xl border px-3.5 py-2 text-base transition-all ${
                          selected
                            ? "border-amber-200/70 bg-amber-200/15 text-white"
                            : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        {option}
                      </button>
                    )
                  })}
                </div>
              </Field>

              <Field className="gap-2.5">
                <Label
                  htmlFor="share-from"
                  className="text-lg font-medium text-zinc-300"
                >
                  Your name
                </Label>
                <Input
                  id="share-from"
                  placeholder="e.g. Sam"
                  value={fromName}
                  onChange={(e) => {
                    setFromName(e.target.value)
                    setCopied(false)
                  }}
                  autoComplete="off"
                  className="h-14 rounded-2xl border-white/15 bg-white/[0.04] px-5 text-xl text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:text-xl dark:bg-white/[0.04]"
                />
              </Field>
            </FieldGroup>

            {toName.trim() && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-center">
                <p className="text-2xl font-bold text-white">
                  Merry Christmas, {toName.trim()}
                </p>
                {fromName.trim() && (
                  <p className="mt-1 text-lg text-zinc-300">
                    {signOff} {fromName.trim()}
                  </p>
                )}
              </div>
            )}

            <Button
              type="submit"
              disabled={!toName.trim()}
              className="h-14 w-full cursor-pointer rounded-2xl bg-white text-xl font-bold text-black transition-all hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {copied ? "Copied Link!" : "Copy Share Link"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
