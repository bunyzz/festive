"use client"

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
} from "react"
import { Check, ChevronDown, Share2 } from "lucide-react"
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

function subscribeNoop() {
  return () => {}
}

function getNativeShareSupport() {
  return typeof navigator !== "undefined" && typeof navigator.share === "function"
}

function getServerShareSupport() {
  return false
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall back to execCommand below for restricted/mobile webviews
    }
  }

  try {
    const textarea = document.createElement("textarea")
    textarea.value = text
    textarea.setAttribute("readonly", "")
    textarea.style.position = "fixed"
    textarea.style.top = "-9999px"
    textarea.style.left = "-9999px"
    textarea.style.opacity = "0"
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    textarea.setSelectionRange(0, text.length)
    const ok = document.execCommand("copy")
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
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
  const [statusMessage, setStatusMessage] = useState("")
  const [fallbackUrl, setFallbackUrl] = useState("")
  const optionRefs = useRef<(HTMLLIElement | null)[]>([])
  const comboboxRef = useRef<HTMLDivElement>(null)
  const toInputRef = useRef<HTMLInputElement>(null)
  const greetingInputRef = useRef<HTMLInputElement>(null)
  const shouldScrollRef = useRef(false)
  const copiedTimeoutRef = useRef<number | null>(null)

  const canNativeShare = useSyncExternalStore(
    subscribeNoop,
    getNativeShareSupport,
    getServerShareSupport
  )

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
    if (!open) return
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      toInputRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!dropdownOpen || !shouldScrollRef.current) return
    const el = optionRefs.current[highlightedIndex]
    el?.scrollIntoView({ block: "nearest" })
  }, [highlightedIndex, dropdownOpen, filteredSignOffs.length])

  useEffect(() => {
    if (!dropdownOpen) return
    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (
        comboboxRef.current &&
        !comboboxRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false)
        setSearchQuery("")
      }
    }
    document.addEventListener("pointerdown", handleOutsidePointerDown)
    return () =>
      document.removeEventListener("pointerdown", handleOutsidePointerDown)
  }, [dropdownOpen])

  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current !== null) {
        window.clearTimeout(copiedTimeoutRef.current)
      }
    }
  }, [])

  function handleOpen() {
    setFromName(defaultFrom.slice(0, MAX_NAME_LENGTH))
    setSearchQuery("")
    setDropdownOpen(false)
    setCopied(false)
    setStatusMessage("")
    setFallbackUrl("")
    setOpen(true)
    posthog.capture("share_dialog_opened")
  }

  function buildShareData() {
    const trimmedTo = normalizeSpaces(toName).slice(0, MAX_NAME_LENGTH)
    const trimmedFrom = normalizeSpaces(fromName).slice(0, MAX_NAME_LENGTH)
    if (!trimmedTo) return null

    const slug = encodeGreetingSlug(trimmedTo, trimmedFrom, signOff)
    const shareUrl = `${window.location.origin}/${slug}`
    return { trimmedTo, trimmedFrom, shareUrl }
  }

  function selectSignOff(option: string) {
    posthog.capture("greeting_style_selected", { sign_off: option })
    setSignOff(option)
    setSearchQuery("")
    setDropdownOpen(false)
    setCopied(false)
    setFallbackUrl("")
  }

  function toggleDropdown() {
    if (dropdownOpen) {
      setDropdownOpen(false)
      setSearchQuery("")
      return
    }
    const currentIdx = Math.max(0, GREETING_SIGNOFFS.indexOf(signOff))
    shouldScrollRef.current = true
    setDropdownOpen(true)
    setSearchQuery("")
    setHighlightedIndex(currentIdx)
    greetingInputRef.current?.focus()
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
      e.stopPropagation()
      setDropdownOpen(false)
      setSearchQuery("")
    }
  }

  async function handleCopy(e: FormEvent) {
    e.preventDefault()
    const data = buildShareData()
    if (!data) return

    const ok = await copyTextWithFallback(data.shareUrl)
    if (ok) {
      posthog.capture("greeting_link_copied", {
        sign_off: signOff,
        has_sender_name: Boolean(data.trimmedFrom),
      })
      setFallbackUrl("")
      setCopied(true)
      setStatusMessage("Share link copied to clipboard.")
      if (copiedTimeoutRef.current !== null) {
        window.clearTimeout(copiedTimeoutRef.current)
      }
      copiedTimeoutRef.current = window.setTimeout(() => {
        setCopied(false)
        copiedTimeoutRef.current = null
      }, 2000)
    } else {
      setFallbackUrl(data.shareUrl)
      setStatusMessage(
        "Automatic copy failed. Use the link box below to copy manually."
      )
    }
  }

  async function handleNativeShare() {
    const data = buildShareData()
    if (!data || !navigator.share) return

    try {
      await navigator.share({
        title: `Merry Christmas, ${data.trimmedTo}`,
        text: data.trimmedFrom
          ? `Merry Christmas, ${data.trimmedTo}! ${signOff} ${data.trimmedFrom}`
          : `Merry Christmas, ${data.trimmedTo}!`,
        url: data.shareUrl,
      })
      posthog.capture("greeting_link_copied", {
        sign_off: signOff,
        has_sender_name: Boolean(data.trimmedFrom),
        method: "web_share",
      })
      setStatusMessage("Greeting shared.")
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return
      }
      setFallbackUrl(data.shareUrl)
      setStatusMessage(
        "Could not open share sheet. You can copy the link manually below."
      )
    }
  }

  return (
    <>
      <Button
        onClick={handleOpen}
        className="relative h-9 cursor-pointer bg-white px-3 text-xs font-semibold text-black shadow-lg hover:bg-zinc-200 before:absolute before:-inset-x-0.5 before:-inset-y-1.5 before:content-[''] desktop:h-9 desktop:px-3.5 desktop:text-sm"
      >
        Share
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-w-[min(86vw,22rem)] rounded-2xl border border-white/10 bg-zinc-950/95 p-6 shadow-[0_0_70px_-15px_rgba(255,217,138,0.22)] ring-0 backdrop-blur-xl desktop:max-w-xl desktop:rounded-3xl desktop:p-9"
          style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl desktop:rounded-3xl"
          >
            <div className="absolute inset-x-0 top-0 h-24 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,217,138,0.14),transparent_75%)] desktop:h-32" />
          </div>

          <form onSubmit={handleCopy} className="relative grid gap-4 desktop:gap-6">
            <DialogHeader className="gap-1.5 pr-10 desktop:gap-2">
              <DialogTitle
                className="text-[1.8rem] font-bold tracking-tight text-white desktop:text-4xl"
                style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
              >
                Share a tree
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-zinc-400 desktop:text-lg">
                Create a personalized Christmas tree link to send to someone
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="gap-3.5 desktop:gap-5">
              <Field className="gap-2 desktop:gap-2.5">
                <Label
                  htmlFor="share-to"
                  className="text-sm font-medium text-zinc-300 desktop:text-lg"
                >
                  Who is it for?
                </Label>
                <Input
                  ref={toInputRef}
                  id="share-to"
                  placeholder="e.g. Alex"
                  value={toName}
                  maxLength={MAX_NAME_LENGTH}
                  onChange={(e) => {
                    setToName(e.target.value.slice(0, MAX_NAME_LENGTH))
                    setCopied(false)
                    setFallbackUrl("")
                  }}
                  autoComplete="off"
                  className="h-11 rounded-xl border-white/15 bg-white/[0.04] px-4 text-base text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:h-14 desktop:rounded-2xl desktop:px-5 desktop:text-xl dark:bg-white/[0.04]"
                />
              </Field>

              <Field className="gap-2 desktop:gap-2.5">
                <Label
                  htmlFor="share-greeting"
                  className="text-sm font-medium text-zinc-300 desktop:text-lg"
                >
                  Greeting style
                </Label>
                <div
                  ref={comboboxRef}
                  className="relative"
                  onBlur={(e) => {
                    const nextFocused = e.relatedTarget as Node | null
                    if (
                      nextFocused &&
                      !comboboxRef.current?.contains(nextFocused)
                    ) {
                      setDropdownOpen(false)
                      setSearchQuery("")
                    }
                  }}
                >
                  <Input
                    ref={greetingInputRef}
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
                      if (dropdownOpen) return
                      const currentIdx = Math.max(
                        0,
                        GREETING_SIGNOFFS.indexOf(signOff)
                      )
                      shouldScrollRef.current = true
                      setDropdownOpen(true)
                      setSearchQuery("")
                      setHighlightedIndex(currentIdx)
                    }}
                    onClick={() => {
                      if (!dropdownOpen) {
                        const currentIdx = Math.max(
                          0,
                          GREETING_SIGNOFFS.indexOf(signOff)
                        )
                        shouldScrollRef.current = true
                        setDropdownOpen(true)
                        setSearchQuery("")
                        setHighlightedIndex(currentIdx)
                      }
                    }}
                    onChange={(e) => {
                      shouldScrollRef.current = true
                      setSearchQuery(e.target.value)
                      setDropdownOpen(true)
                      setHighlightedIndex(0)
                    }}
                    onKeyDown={handleSearchKeyDown}
                    autoComplete="off"
                    className="h-11 rounded-xl border-white/15 bg-white/[0.04] pr-12 pl-4 text-base text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:h-14 desktop:rounded-2xl desktop:pr-14 desktop:pl-5 desktop:text-xl dark:bg-white/[0.04]"
                  />
                  <button
                    type="button"
                    aria-label={
                      dropdownOpen
                        ? "Close greeting style options"
                        : "Open greeting style options"
                    }
                    aria-expanded={dropdownOpen}
                    aria-controls="greeting-options-list"
                    onClick={toggleDropdown}
                    className="absolute top-1/2 right-0.5 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-zinc-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 desktop:right-1.5"
                  >
                    <ChevronDown
                      aria-hidden="true"
                      className={`size-4 transition-transform desktop:size-5 ${
                        dropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {dropdownOpen && (
                    <ul
                      id="greeting-options-list"
                      role="listbox"
                      aria-label="Greeting styles"
                      className="absolute z-50 mt-2 max-h-52 w-full overflow-y-auto overscroll-contain rounded-xl border border-white/15 bg-zinc-900/95 p-1.5 shadow-2xl backdrop-blur-xl desktop:max-h-64 desktop:rounded-2xl"
                    >
                      {filteredGroups.length === 0 ? (
                        <li className="px-3 py-2.5 text-sm text-zinc-400 desktop:px-4 desktop:py-3 desktop:text-base">
                          No matching greetings
                        </li>
                      ) : (
                        filteredGroups.map((group, groupIndex) => (
                          <li
                            key={group.category}
                            role="presentation"
                            className={groupIndex > 0 ? "mt-1.5 border-t border-white/10 pt-1.5" : ""}
                          >
                            <div className="px-3 py-1 text-[11px] font-semibold tracking-wider text-amber-200/75 uppercase desktop:text-xs">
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
                                    onClick={() => selectSignOff(option)}
                                    onMouseEnter={() => {
                                      shouldScrollRef.current = false
                                      setHighlightedIndex(index)
                                    }}
                                    className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors desktop:min-h-0 desktop:rounded-xl desktop:px-4 desktop:py-2.5 desktop:text-lg ${
                                      isHighlighted
                                        ? "bg-white/10 text-white"
                                        : isSelected
                                          ? "text-amber-200"
                                          : "text-zinc-300"
                                    }`}
                                  >
                                    <span>{option}</span>
                                    {isSelected && (
                                      <Check
                                        aria-hidden="true"
                                        className="size-3.5 shrink-0 text-amber-200 desktop:size-4"
                                      />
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

              <Field className="gap-2 desktop:gap-2.5">
                <Label
                  htmlFor="share-from"
                  className="text-sm font-medium text-zinc-300 desktop:text-lg"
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
                    setFallbackUrl("")
                  }}
                  autoComplete="given-name"
                  className="h-11 rounded-xl border-white/15 bg-white/[0.04] px-4 text-base text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:h-14 desktop:rounded-2xl desktop:px-5 desktop:text-xl dark:bg-white/[0.04]"
                />
              </Field>
            </FieldGroup>

            {normalizeSpaces(toName) && (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-center desktop:rounded-2xl desktop:px-5 desktop:py-4">
                <p className="break-words text-lg font-bold text-white desktop:text-2xl">
                  Merry Christmas, {normalizeSpaces(toName)}
                </p>
                {normalizeSpaces(fromName) && (
                  <p className="mt-1 break-words text-sm text-zinc-300 desktop:text-lg">
                    {signOff} {normalizeSpaces(fromName)}
                  </p>
                )}
              </div>
            )}

            {fallbackUrl && (
              <div className="grid gap-1.5 rounded-xl border border-amber-200/30 bg-amber-200/5 p-3">
                <Label
                  htmlFor="share-fallback-url"
                  className="text-xs font-medium text-amber-200 desktop:text-sm"
                >
                  Copy your link manually:
                </Label>
                <Input
                  id="share-fallback-url"
                  readOnly
                  value={fallbackUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="h-10 rounded-lg border-white/15 bg-black/40 px-3 text-sm text-white"
                />
              </div>
            )}

            <div className="flex flex-col gap-2.5 desktop:flex-row">
              <Button
                type="submit"
                disabled={!normalizeSpaces(toName)}
                className="min-h-11 h-11 flex-1 cursor-pointer rounded-xl bg-white text-base font-bold text-black transition-all hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 desktop:h-14 desktop:rounded-2xl desktop:text-xl"
              >
                {copied ? "Copied Link!" : "Copy Share Link"}
              </Button>
              {canNativeShare && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={!normalizeSpaces(toName)}
                  onClick={handleNativeShare}
                  className="min-h-11 h-11 cursor-pointer rounded-xl border-white/20 bg-white/[0.05] px-4 text-base font-semibold text-white hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 desktop:h-14 desktop:rounded-2xl desktop:px-6 desktop:text-xl"
                >
                  <Share2 className="size-4 desktop:size-5" aria-hidden="true" />
                  <span>Share</span>
                </Button>
              )}
            </div>

            <span className="sr-only" role="status" aria-live="polite">
              {statusMessage}
            </span>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
