"use client"

import { ArrowRight, Sparkles, User } from "lucide-react"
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
import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  MAX_NAME_LENGTH,
  normalizeSpaces,
} from "@/lib/greeting"

type AskNameProps = {
  open: boolean
  onSubmit: (name: string) => void
}

export function AskName({ open, onSubmit }: AskNameProps) {
  const [name, setName] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const trimmedPreview = normalizeSpaces(name)

  useEffect(() => {
    if (!open) return
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      inputRef.current?.focus()
    }
  }, [open])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmedName = normalizeSpaces(name).slice(0, MAX_NAME_LENGTH)
    if (!trimmedName) return

    try {
      localStorage.setItem("name", trimmedName)
    } catch {
      // Ignore storage failures in restricted browser modes
    }
    setName("")
    onSubmit(trimmedName)
  }

  return (
    <Dialog open={open} onOpenChange={() => {}} disablePointerDismissal>
      <DialogContent
        className="max-w-[min(90vw,24rem)] rounded-2xl border border-white/15 bg-zinc-950/95 p-6 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.9),0_0_60px_-18px_rgba(255,217,138,0.24)] ring-0 backdrop-blur-xl desktop:max-w-lg desktop:rounded-3xl desktop:p-8"
        style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
        showCloseButton={false}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl desktop:rounded-3xl"
        >
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/45 to-transparent" />
          <div className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_80%_65%_at_50%_0%,rgba(255,217,138,0.16),transparent_75%)] desktop:h-40" />
        </div>

        <form onSubmit={handleSubmit} className="relative grid gap-5 desktop:gap-6">
          <DialogHeader className="gap-2 desktop:gap-2.5">
            <div className="mb-1 inline-flex w-fit items-center gap-2 rounded-full border border-amber-200/20 bg-amber-200/10 px-3 py-1 text-xs font-medium text-amber-200">
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>Personalized Tree</span>
            </div>
            <DialogTitle
              className="text-2xl font-bold tracking-tight text-white desktop:text-4xl"
              style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
            >
              Enter your name
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-zinc-400 desktop:text-base">
              We&apos;ll decorate a Christmas tree and greeting just for you.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field className="gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <Label
                  htmlFor="name-1"
                  className="text-sm font-medium text-zinc-200 desktop:text-base"
                >
                  Your name
                </Label>
                {name.length > 0 && (
                  <span className="font-sans text-xs text-zinc-500">
                    {name.length}/{MAX_NAME_LENGTH}
                  </span>
                )}
              </div>
              <div className="relative">
                <User
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400 desktop:left-4 desktop:size-5"
                />
                <Input
                  ref={inputRef}
                  id="name-1"
                  name="name"
                  placeholder="e.g. Alex"
                  value={name}
                  maxLength={MAX_NAME_LENGTH}
                  onChange={(e) => setName(e.target.value.slice(0, MAX_NAME_LENGTH))}
                  autoComplete="given-name"
                  enterKeyHint="go"
                  className="h-12 rounded-xl border-white/15 bg-white/[0.04] pr-4 pl-10 text-base text-white placeholder:text-zinc-500 transition-all hover:border-white/25 hover:bg-white/[0.06] focus-visible:border-amber-200/60 focus-visible:bg-white/[0.08] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:h-14 desktop:rounded-2xl desktop:pr-5 desktop:pl-12 desktop:text-xl dark:bg-white/[0.04]"
                />
              </div>
            </Field>
          </FieldGroup>

          {trimmedPreview && (
            <div className="rounded-xl border border-amber-200/20 bg-gradient-to-b from-amber-200/[0.07] to-white/[0.02] px-4 py-3 text-center desktop:rounded-2xl">
              <p className="font-sans text-[11px] font-semibold tracking-wider text-amber-200/75 uppercase">
                Preview
              </p>
              <p className="mt-1 break-words text-lg font-bold text-white desktop:text-xl">
                Merry Christmas, {trimmedPreview}
              </p>
            </div>
          )}

          <Button
            type="submit"
            disabled={!trimmedPreview}
            className="min-h-11 h-12 w-full cursor-pointer rounded-xl bg-gradient-to-b from-amber-100 to-amber-200 text-base font-bold text-zinc-950 shadow-[0_6px_24px_-6px_rgba(255,217,138,0.45)] transition-all hover:from-white hover:to-amber-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none desktop:h-13 desktop:rounded-2xl desktop:text-lg"
          >
            <span>See My Tree</span>
            <ArrowRight className="size-4 desktop:size-5" aria-hidden="true" />
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}