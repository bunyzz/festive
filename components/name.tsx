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
  sanitizeNameInput,
} from "@/lib/greeting"

type AskNameProps = {
  open: boolean
  onSubmit: (name: string) => void
}

export function AskName({ open, onSubmit }: AskNameProps) {
  const [name, setName] = useState("")

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmedName = normalizeSpaces(sanitizeNameInput(name))
    if (!trimmedName) return

    localStorage.setItem("name", trimmedName)
    setName("")
    onSubmit(trimmedName)
  }

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="overflow-hidden rounded-3xl border border-white/10 bg-zinc-950/95 p-9 shadow-[0_0_70px_-15px_rgba(255,217,138,0.22)] ring-0 backdrop-blur-xl sm:max-w-xl"
        style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
        showCloseButton={false}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,217,138,0.14),transparent_75%)]"
        />

        <form onSubmit={handleSubmit} className="relative grid gap-7">
          <DialogHeader className="gap-3">
            <DialogTitle
              className="text-4xl font-bold tracking-tight text-white"
              style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
            >
              Enter your name
            </DialogTitle>
            <DialogDescription className="text-lg leading-relaxed text-zinc-400">
              Personalize your Christmas tree with your name
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field className="gap-3">
              <Label
                htmlFor="name-1"
                className="text-lg font-medium text-zinc-300"
              >
                Your name
              </Label>
              <Input
                id="name-1"
                name="name"
                placeholder="e.g. Greggory heffley"
                value={name}
                maxLength={MAX_NAME_LENGTH}
                onChange={(e) => setName(sanitizeNameInput(e.target.value))}
                autoComplete="off"
                autoFocus
                className="h-16 rounded-2xl border-white/15 bg-white/[0.04] px-5 text-2xl text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:text-2xl dark:bg-white/[0.04]"
              />
            </Field>
          </FieldGroup>

          <Button
            type="submit"
            disabled={!normalizeSpaces(name)}
            className="h-14 w-full cursor-pointer rounded-2xl bg-white text-xl font-bold text-black transition-all hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            See My Tree
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}