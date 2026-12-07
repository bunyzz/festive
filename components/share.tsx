"use client"

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react"
import { Check, ChevronDown } from "lucide-react"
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
import {
  encodeGreetingSlug,
  GREETING_SIGNOFFS,
  GREETING_SIGNOFF_CATEGORIES,
  MAX_NAME_LENGTH,
  normalizeSpaces,
} from "@/lib/greeting"

type ShareGreetingProps = {
  defaultFrom: string
}

export function ShareGreeting({ defaultFrom }: ShareGreetingProps) {
  const [open, setOpen] = useState(false)
  const [toName, setToName] = useState("")
  const [fromName, setFromName] = useState(() =>
    defaultFrom.slice(0, MAX_NAME_LENGTH)
  )
  const [signOff, setSignOff] = useState<string>(GREETING_SIGNOFFS[0])
  const [searchQuery, setSearchQuery] = useState("")
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [copied, setCopied] = useState(false)
  const optionRefs = useRef<(HTMLLIElement | null)[]>([])
  const shouldScrollRef = useRef(false)

  const filteredGroups = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    let runningIndex = 0

    return GREETING_SIGNOFF_CATEGORIES.map((group) => {
      const categoryMatches =
        query.length > 0 && group.category.toLowerCase().includes(query)
      const matchingOptions = categoryMatches
        ? group.options
        : group.options.filter((option) =>
            option.toLowerCase().includes(query)
          )

      const items = matchingOptions.map((option) => ({
        option,
        index: runningIndex++,
      }))

      return {
        category: group.category,
        items,
      }
    }).filter((group) => group.items.length > 0)
  }, [searchQuery])

  const filteredSignOffs = useMemo(
    () =>
      filteredGroups.flatMap((group) => group.items.map((item) => item.option)),
    [filteredGroups]
  )

  useEffect(() => {
    if (!dropdownOpen || !shouldScrollRef.current) return
    const el = optionRefs.current[highlightedIndex]
    el?.scrollIntoView({ block: "nearest" })
  }, [highlightedIndex, dropdownOpen, filteredSignOffs.length])

  function handleOpen() {
    setFromName(defaultFrom.slice(0, MAX_NAME_LENGTH))
    setSearchQuery("")
    setDropdownOpen(false)
    setCopied(false)
    setOpen(true)
    posthog.capture("share_dialog_opened")
  }

  function selectSignOff(option: string) {
    posthog.capture("greeting_style_selected", { sign_off: option })
    setSignOff(option)
    setSearchQuery("")
    setDropdownOpen(false)
    setCopied(false)
  }

  function handleSearchKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!dropdownOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault()
      const currentIdx = Math.max(0, filteredSignOffs.indexOf(signOff))
      shouldScrollRef.current = true
      setDropdownOpen(true)
      setHighlightedIndex(currentIdx)
      return
    }

    if (!dropdownOpen) return

    if (e.key === "ArrowDown") {
      e.preventDefault()
      if (filteredSignOffs.length > 0) {
        shouldScrollRef.current = true
        setHighlightedIndex((prev) => (prev + 1) % filteredSignOffs.length)
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      if (filteredSignOffs.length > 0) {
        shouldScrollRef.current = true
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
    const trimmedTo = normalizeSpaces(toName).slice(0, MAX_NAME_LENGTH)
    const trimmedFrom = normalizeSpaces(fromName).slice(0, MAX_NAME_LENGTH)
    if (!trimmedTo) return

    const slug = encodeGreetingSlug(trimmedTo, trimmedFrom, signOff)
    const shareUrl = `${window.location.origin}/${slug}`

    try {
      await navigator.clipboard.writeText(shareUrl)
      posthog.capture("greeting_link_copied", {
        sign_off: signOff,
        has_sender_name: Boolean(trimmedFrom),
      })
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
          className="max-h-[calc(100dvh-2rem)] max-w-[min(80vw,22rem)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-zinc-950/95 p-6 shadow-[0_0_70px_-15px_rgba(255,217,138,0.22)] ring-0 backdrop-blur-xl md:max-h-none md:max-w-xl md:overflow-visible md:rounded-3xl md:p-9"
          style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl md:rounded-3xl"
          >
            <div className="absolute inset-x-0 top-0 h-24 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,217,138,0.14),transparent_75%)] md:h-32" />
          </div>

          <form onSubmit={handleCopy} className="relative grid gap-4 md:gap-6">
            <DialogHeader className="gap-1.5 md:gap-2">
              <DialogTitle
                className="text-[1.8rem] font-bold tracking-tight text-white md:text-4xl"
                style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
              >
                Share a tree
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-zinc-400 md:text-lg">
                Create a personalized Christmas tree link to send to someone
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="gap-3.5 md:gap-5">
              <Field className="gap-2 md:gap-2.5">
                <Label
                  htmlFor="share-to"
                  className="text-sm font-medium text-zinc-300 md:text-lg"
                >
                  Who is it for?
                </Label>
                <Input
                  id="share-to"
                  placeholder="e.g. Alex"
                  value={toName}
                  maxLength={MAX_NAME_LENGTH}
                  onChange={(e) => {
                    setToName(e.target.value.slice(0, MAX_NAME_LENGTH))
                    setCopied(false)
                  }}
                  autoComplete="off"
                  autoFocus
                  className="h-11 rounded-xl border-white/15 bg-white/[0.04] px-4 text-base text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:h-14 md:rounded-2xl md:px-5 md:text-xl dark:bg-white/[0.04]"
                />
              </Field>

              <Field className="gap-2 md:gap-2.5">
                <Label
                  htmlFor="share-greeting"
                  className="text-sm font-medium text-zinc-300 md:text-lg"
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
                    aria-activedescendant={
                      dropdownOpen && filteredSignOffs[highlightedIndex]
                        ? `greeting-option-${highlightedIndex}`
                        : undefined
                    }
                    placeholder="Search greetings or categories (e.g. funny, rude)..."
                    value={dropdownOpen ? searchQuery : signOff}
                    onFocus={() => {
                      const currentIdx = Math.max(
                        0,
                        GREETING_SIGNOFFS.indexOf(signOff)
                      )
                      shouldScrollRef.current = true
                      setDropdownOpen(true)
                      setSearchQuery("")
                      setHighlightedIndex(currentIdx)
                    }}
                    onBlur={() => {
                      setDropdownOpen(false)
                      setSearchQuery("")
                    }}
                    onChange={(e) => {
                      shouldScrollRef.current = true
                      setSearchQuery(e.target.value)
                      setDropdownOpen(true)
                      setHighlightedIndex(0)
                    }}
                    onKeyDown={handleSearchKeyDown}
                    autoComplete="off"
                    className="h-11 rounded-xl border-white/15 bg-white/[0.04] pr-10 pl-4 text-base text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:h-14 md:rounded-2xl md:pr-12 md:pl-5 md:text-xl dark:bg-white/[0.04]"
                  />
                  <ChevronDown
                    className={`pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-zinc-400 transition-transform md:right-4 md:size-5 ${
                      dropdownOpen ? "rotate-180" : ""
                    }`}
                  />

                  {dropdownOpen && (
                    <ul
                      id="greeting-options-list"
                      role="listbox"
                      className="absolute z-50 mt-2 max-h-48 w-full overflow-y-auto overscroll-contain rounded-xl border border-white/15 bg-zinc-900/95 p-1.5 shadow-2xl backdrop-blur-xl [scrollbar-width:none] [-ms-overflow-style:none] md:max-h-64 md:rounded-2xl [&::-webkit-scrollbar]:hidden"
                    >
                      {filteredGroups.length === 0 ? (
                        <li className="px-3 py-2 text-sm text-zinc-400 md:px-4 md:py-3 md:text-base">
                          No matching greetings
                        </li>
                      ) : (
                        filteredGroups.map((group, groupIndex) => (
                          <li
                            key={group.category}
                            role="presentation"
                            className={groupIndex > 0 ? "mt-1.5 border-t border-white/10 pt-1.5" : ""}
                          >
                            <div className="px-3 py-1 text-[11px] font-semibold tracking-wider text-amber-200/75 uppercase md:text-xs">
                              {group.category}
                            </div>
                            <ul role="group" aria-label={group.category}>
                              {group.items.map(({ option, index }) => {
                                const isSelected = option === signOff
                                const isHighlighted = index === highlightedIndex
                                return (
                                  <li
                                    key={option}
                                    id={`greeting-option-${index}`}
                                    ref={(el) => {
                                      optionRefs.current[index] = el
                                    }}
                                    role="option"
                                    aria-selected={isSelected}
                                    onMouseDown={(e) => {
                                      e.preventDefault()
                                      selectSignOff(option)
                                    }}
                                    onMouseEnter={() => {
                                      shouldScrollRef.current = false
                                      setHighlightedIndex(index)
                                    }}
                                    className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors md:rounded-xl md:px-4 md:py-2.5 md:text-lg ${
                                      isHighlighted
                                        ? "bg-white/10 text-white"
                                        : isSelected
                                          ? "text-amber-200"
                                          : "text-zinc-300"
                                    }`}
                                  >
                                    <span>{option}</span>
                                    {isSelected && (
                                      <Check className="size-3.5 shrink-0 text-amber-200 md:size-4" />
                                    )}
                                  </li>
                                )
                              })}
                            </ul>
                          </li>
                        ))
                      )}
                    </ul>
                  )}
                </div>
              </Field>

              <Field className="gap-2 md:gap-2.5">
                <Label
                  htmlFor="share-from"
                  className="text-sm font-medium text-zinc-300 md:text-lg"
                >
                  Your name
                </Label>
                <Input
                  id="share-from"
                  placeholder="e.g. Sam"
                  value={fromName}
                  maxLength={MAX_NAME_LENGTH}
                  onChange={(e) => {
                    setFromName(e.target.value.slice(0, MAX_NAME_LENGTH))
                    setCopied(false)
                  }}
                  autoComplete="off"
                  className="h-11 rounded-xl border-white/15 bg-white/[0.04] px-4 text-base text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:h-14 md:rounded-2xl md:px-5 md:text-xl dark:bg-white/[0.04]"
                />
              </Field>
            </FieldGroup>

            {normalizeSpaces(toName) && (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-center md:rounded-2xl md:px-5 md:py-4">
                <p className="text-lg font-bold text-white md:text-2xl">
                  Merry Christmas, {normalizeSpaces(toName)}
                </p>
                {normalizeSpaces(fromName) && (
                  <p className="mt-1 text-sm text-zinc-300 md:text-lg">
                    {signOff} {normalizeSpaces(fromName)}
                  </p>
                )}
              </div>
            )}

            <Button
              type="submit"
              disabled={!toName.trim()}
              className="h-11 w-full cursor-pointer rounded-xl bg-white text-base font-bold text-black transition-all hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 md:h-14 md:rounded-2xl md:text-xl"
            >
              {copied ? "Copied Link!" : "Copy Share Link"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
