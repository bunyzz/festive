"use client"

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
        className="max-w-[min(86vw,22rem)] rounded-2xl border border-white/10 bg-zinc-950/95 p-6 shadow-[0_0_70px_-15px_rgba(255,217,138,0.22)] ring-0 backdrop-blur-xl desktop:max-w-xl desktop:rounded-3xl desktop:p-9"
        style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
        showCloseButton={false}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl desktop:rounded-3xl"
        >
          <div className="absolute inset-x-0 top-0 h-24 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,217,138,0.14),transparent_75%)] desktop:h-32" />
        </div>

        <form onSubmit={handleSubmit} className="relative grid gap-5 desktop:gap-7">
          <DialogHeader className="gap-2 desktop:gap-3">
            <DialogTitle
              className="text-[1.8rem] font-bold tracking-tight text-white desktop:text-4xl"
              style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
            >
              Enter your name
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-zinc-400 desktop:text-lg">
              Personalize your Christmas tree with your name
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field className="gap-2 desktop:gap-3">
              <Label
                htmlFor="name-1"
                className="text-sm font-medium text-zinc-300 desktop:text-lg"
              >
                Your name
              </Label>
              <Input
                ref={inputRef}
                id="name-1"
                name="name"
                placeholder="e.g. Greggory heffley"
                value={name}
                maxLength={MAX_NAME_LENGTH}
                onChange={(e) => setName(e.target.value.slice(0, MAX_NAME_LENGTH))}
                autoComplete="given-name"
                enterKeyHint="go"
                className="h-12 rounded-xl border-white/15 bg-white/[0.04] px-4 text-lg text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:h-16 desktop:rounded-2xl desktop:px-5 desktop:text-2xl dark:bg-white/[0.04]"
              />
            </Field>
          </FieldGroup>

          <Button
            type="submit"
            disabled={!normalizeSpaces(name)}
            className="min-h-11 h-11 w-full cursor-pointer rounded-xl bg-white text-base font-bold text-black transition-all hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 desktop:h-14 desktop:rounded-2xl desktop:text-xl"
          >
            See My Tree
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}