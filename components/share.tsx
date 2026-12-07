"use client"

import { useState, type FormEvent, type KeyboardEvent } from "react"
import { Check, ChevronDown } from "lucide-react"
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
  const [searchQuery, setSearchQuery] = useState("")
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [copied, setCopied] = useState(false)

  const filteredSignOffs = GREETING_SIGNOFFS.filter((option) =>
    option.toLowerCase().includes(searchQuery.trim().toLowerCase())
  )

  function handleOpen() {
    setFromName(defaultFrom)
    setSearchQuery("")
    setDropdownOpen(false)
    setCopied(false)
    setOpen(true)
  }

  function selectSignOff(option: string) {
    setSignOff(option)
    setSearchQuery("")
    setDropdownOpen(false)
    setCopied(false)
  }

  function handleSearchKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!dropdownOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault()
      setDropdownOpen(true)
      setHighlightedIndex(0)
      return
    }

    if (!dropdownOpen) return

    if (e.key === "ArrowDown") {
      e.preventDefault()
      if (filteredSignOffs.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % filteredSignOffs.length)
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      if (filteredSignOffs.length > 0) {
        setHighlightedIndex(
          (prev) => (prev - 1 + filteredSignOffs.length) % filteredSignOffs.length
        )
      }
    } else if (e.key === "Enter") {
      e.preventDefault()
      const match = filteredSignOffs[highlightedIndex] ?? filteredSignOffs[0]
      if (match) {
        selectSignOff(match)
      }
    } else if (e.key === "Escape") {
      e.preventDefault()
      setDropdownOpen(false)
      setSearchQuery("")
    }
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
          className="overflow-visible rounded-3xl border border-white/10 bg-zinc-950/95 p-9 shadow-[0_0_70px_-15px_rgba(255,217,138,0.22)] ring-0 backdrop-blur-xl sm:max-w-xl"
          style={{ fontFamily: '"Comic Sans MS", "Comic Sans", cursive' }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
          >
            <div className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,217,138,0.14),transparent_75%)]" />
          </div>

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
                <Label
                  htmlFor="share-greeting"
                  className="text-lg font-medium text-zinc-300"
                >
                  Greeting style
                </Label>
                <div className="relative">
                  <Input
                    id="share-greeting"
                    role="combobox"
                    aria-expanded={dropdownOpen}
                    aria-controls="greeting-options-list"
                    aria-autocomplete="list"
                    placeholder="Type to search greetings..."
                    value={dropdownOpen ? searchQuery : signOff}
                    onFocus={() => {
                      setDropdownOpen(true)
                      setSearchQuery("")
                      setHighlightedIndex(0)
                    }}
                    onBlur={() => {
                      setDropdownOpen(false)
                      setSearchQuery("")
                    }}
                    onChange={(e) => {
                      setSearchQuery(e.target.value)
                      setDropdownOpen(true)
                      setHighlightedIndex(0)
                    }}
                    onKeyDown={handleSearchKeyDown}
                    autoComplete="off"
                    className="h-14 rounded-2xl border-white/15 bg-white/[0.04] pr-12 pl-5 text-xl text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:text-xl dark:bg-white/[0.04]"
                  />
                  <ChevronDown
                    className={`pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-zinc-400 transition-transform ${
                      dropdownOpen ? "rotate-180" : ""
                    }`}
                  />

                  {dropdownOpen && (
                    <ul
                      id="greeting-options-list"
                      role="listbox"
                      className="absolute z-50 mt-2 max-h-56 w-full overflow-y-auto rounded-2xl border border-white/15 bg-zinc-900/95 p-1.5 shadow-2xl backdrop-blur-xl [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {filteredSignOffs.length === 0 ? (
                        <li className="px-4 py-3 text-base text-zinc-400">
                          No matching greetings
                        </li>
                      ) : (
                        filteredSignOffs.map((option, index) => {
                          const isSelected = option === signOff
                          const isHighlighted = index === highlightedIndex
                          return (
                            <li
                              key={option}
                              role="option"
                              aria-selected={isSelected}
                              onMouseDown={(e) => {
                                e.preventDefault()
                                selectSignOff(option)
                              }}
                              onMouseEnter={() => setHighlightedIndex(index)}
                              className={`flex cursor-pointer items-center justify-between rounded-xl px-4 py-2.5 text-lg transition-colors ${
                                isHighlighted
                                  ? "bg-white/10 text-white"
                                  : isSelected
                                    ? "text-amber-200"
                                    : "text-zinc-300"
                              }`}
                            >
                              <span>{option}</span>
                              {isSelected && (
                                <Check className="size-4 text-amber-200" />
                              )}
                            </li>
                          )
                        })
                      )}
                    </ul>
                  )}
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
