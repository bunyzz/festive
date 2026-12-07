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
import { useState, type FormEvent } from "react"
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

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmedName = normalizeSpaces(name).slice(0, MAX_NAME_LENGTH)
    if (!trimmedName) return

    localStorage.setItem("name", trimmedName)
    setName("")
    onSubmit(trimmedName)
  }

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="max-w-[min(80vw,22rem)] overflow-x-hidden overflow-y-auto rounded-2xl border border-white/10 bg-zinc-950/95 p-6 shadow-[0_0_70px_-15px_rgba(255,217,138,0.22)] ring-0 backdrop-blur-xl md:max-w-xl md:overflow-hidden md:rounded-3xl md:p-9"
        style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
        showCloseButton={false}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,217,138,0.14),transparent_75%)] md:h-32"
        />

        <form onSubmit={handleSubmit} className="relative grid gap-5 md:gap-7">
          <DialogHeader className="gap-2 md:gap-3">
            <DialogTitle
              className="text-[1.8rem] font-bold tracking-tight text-white md:text-4xl"
              style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
            >
              Enter your name
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-zinc-400 md:text-lg">
              Personalize your Christmas tree with your name
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field className="gap-2 md:gap-3">
              <Label
                htmlFor="name-1"
                className="text-sm font-medium text-zinc-300 md:text-lg"
              >
                Your name
              </Label>
              <Input
                id="name-1"
                name="name"
                placeholder="e.g. Greggory heffley"
                value={name}
                maxLength={MAX_NAME_LENGTH}
                onChange={(e) => setName(e.target.value.slice(0, MAX_NAME_LENGTH))}
                autoComplete="off"
                autoFocus
                className="h-12 rounded-xl border-white/15 bg-white/[0.04] px-4 text-lg text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:h-16 md:rounded-2xl md:px-5 md:text-2xl dark:bg-white/[0.04]"
              />
            </Field>
          </FieldGroup>

          <Button
            type="submit"
            disabled={!normalizeSpaces(name)}
            className="h-11 w-full cursor-pointer rounded-xl bg-white text-base font-bold text-black transition-all hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 md:h-14 md:rounded-2xl md:text-xl"
          >
            See My Tree
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}