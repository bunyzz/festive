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
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Gift,
  Share2,
  Shuffle,
  Sparkles,
  User,
} from "lucide-react"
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

const ALL_CATEGORY = "All"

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
  const [activeCategory, setActiveCategory] = useState<string>(ALL_CATEGORY)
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

  const trimmedTo = normalizeSpaces(toName).slice(0, MAX_NAME_LENGTH)
  const trimmedFrom = normalizeSpaces(fromName).slice(0, MAX_NAME_LENGTH)

  const filteredGroups = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    let runningIndex = 0

    return GREETING_SIGNOFF_CATEGORIES.filter(
      (group) =>
        activeCategory === ALL_CATEGORY || group.category === activeCategory
    )
      .map((group) => {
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
      })
      .filter((group) => group.items.length > 0)
  }, [searchQuery, activeCategory])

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
    setActiveCategory(ALL_CATEGORY)
    setSearchQuery("")
    setDropdownOpen(false)
    setCopied(false)
    setStatusMessage("")
    setFallbackUrl("")
    setOpen(true)
    posthog.capture("share_dialog_opened")
  }

  function buildShareData() {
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

  function handleCategoryClick(category: string) {
    setActiveCategory(category)
    setSearchQuery("")
    setCopied(false)
    setFallbackUrl("")
    if (category !== ALL_CATEGORY) {
      const group = GREETING_SIGNOFF_CATEGORIES.find(
        (g) => g.category === category
      )
      if (group && !group.options.includes(signOff)) {
        setSignOff(group.options[0])
      }
      shouldScrollRef.current = true
      setHighlightedIndex(0)
      setDropdownOpen(true)
    }
  }

  function handleRandomizeSignOff() {
    const pool =
      activeCategory === ALL_CATEGORY
        ? GREETING_SIGNOFFS
        : (GREETING_SIGNOFF_CATEGORIES.find(
            (g) => g.category === activeCategory
          )?.options ?? GREETING_SIGNOFFS)
    const candidates = pool.length > 1 ? pool.filter((o) => o !== signOff) : pool
    const picked = candidates[Math.floor(Math.random() * candidates.length)]
    if (picked) {
      selectSignOff(picked)
      setStatusMessage(`Selected greeting style: ${picked}`)
    }
  }

  function toggleDropdown() {
    if (dropdownOpen) {
      setDropdownOpen(false)
      setSearchQuery("")
      return
    }
    const currentIdx = Math.max(0, filteredSignOffs.indexOf(signOff))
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

  function handlePreviewLink() {
    const data = buildShareData()
    if (!data) return
    window.open(data.shareUrl, "_blank", "noopener,noreferrer")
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
      }, 2400)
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

  const categoryNames = [
    ALL_CATEGORY,
    ...GREETING_SIGNOFF_CATEGORIES.map((g) => g.category),
  ]

  return (
    <>
      <Button
        onClick={handleOpen}
        className="min-h-11 cursor-pointer gap-2 bg-gradient-to-b from-amber-100 to-amber-200 px-5 text-sm font-bold text-zinc-950 shadow-[0_6px_24px_-6px_rgba(255,217,138,0.45)] transition-all hover:from-white hover:to-amber-100"
      >
        <Gift className="size-4" aria-hidden="true" />
        <span>Share a Tree</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-w-[min(90vw,25rem)] rounded-2xl border border-white/15 bg-zinc-950/95 p-6 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.9),0_0_60px_-18px_rgba(255,217,138,0.24)] ring-0 backdrop-blur-xl desktop:max-w-xl desktop:rounded-3xl desktop:p-8"
          style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl desktop:rounded-3xl"
          >
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/45 to-transparent" />
            <div className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_80%_65%_at_50%_0%,rgba(255,217,138,0.16),transparent_75%)] desktop:h-40" />
          </div>

          <form onSubmit={handleCopy} className="relative grid gap-4 desktop:gap-5">
            <DialogHeader className="gap-1.5 pr-10 desktop:gap-2">
              <div className="mb-1 inline-flex w-fit items-center gap-2 rounded-full border border-amber-200/20 bg-amber-200/10 px-3 py-1 text-xs font-medium text-amber-200">
                <Gift className="size-3.5" aria-hidden="true" />
                <span>Send a Greeting</span>
              </div>
              <DialogTitle
                className="text-2xl font-bold tracking-tight text-white desktop:text-4xl"
                style={{ fontFamily: '"Comic Sans MS", "Comic Sans", var(--font-comic-relief), cursive' }}
              >
                Share a tree
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-zinc-400 desktop:text-base">
                Create a personalized Christmas tree link to send to someone.
              </DialogDescription>
            </DialogHeader>

            <FieldGroup className="gap-4">
              <div className="grid gap-3.5 desktop:grid-cols-2 desktop:gap-4">
                <Field className="gap-2">
                  <Label
                    htmlFor="share-to"
                    className="text-sm font-medium text-zinc-200 desktop:text-base"
                  >
                    Who is it for?
                  </Label>
                  <div className="relative">
                    <User
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400"
                    />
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
                      className="h-11 rounded-xl border-white/15 bg-white/[0.04] pr-4 pl-10 text-base text-white placeholder:text-zinc-500 transition-all hover:border-white/25 hover:bg-white/[0.06] focus-visible:border-amber-200/60 focus-visible:bg-white/[0.08] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:h-12 desktop:rounded-2xl desktop:text-lg dark:bg-white/[0.04]"
                    />
                  </div>
                </Field>

                <Field className="gap-2">
                  <Label
                    htmlFor="share-from"
                    className="text-sm font-medium text-zinc-200 desktop:text-base"
                  >
                    Your name{" "}
                    <span className="font-sans text-xs font-normal text-zinc-500">
                      (optional)
                    </span>
                  </Label>
                  <div className="relative">
                    <User
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400"
                    />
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
                      className="h-11 rounded-xl border-white/15 bg-white/[0.04] pr-4 pl-10 text-base text-white placeholder:text-zinc-500 transition-all hover:border-white/25 hover:bg-white/[0.06] focus-visible:border-amber-200/60 focus-visible:bg-white/[0.08] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:h-12 desktop:rounded-2xl desktop:text-lg dark:bg-white/[0.04]"
                    />
                  </div>
                </Field>
              </div>

              <Field className="gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="share-greeting"
                    className="text-sm font-medium text-zinc-200 desktop:text-base"
                  >
                    Greeting style
                  </Label>
                  <button
                    type="button"
                    onClick={handleRandomizeSignOff}
                    className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-sans text-xs font-medium text-amber-200 transition-colors hover:border-amber-200/30 hover:bg-amber-200/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60"
                  >
                    <Shuffle className="size-3" aria-hidden="true" />
                    <span>Surprise me</span>
                  </button>
                </div>

                {/* Quick mood category pills */}
                <div
                  role="group"
                  aria-label="Filter greeting style by mood"
                  className="flex flex-wrap gap-1.5"
                >
                  {categoryNames.map((category) => {
                    const isActive = activeCategory === category
                    return (
                      <button
                        key={category}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => handleCategoryClick(category)}
                        className={`min-h-8 cursor-pointer rounded-full border px-3 py-1 font-sans text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 ${
                          isActive
                            ? "border-amber-200/50 bg-amber-200/15 text-amber-100"
                            : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/20 hover:bg-white/[0.07] hover:text-zinc-200"
                        }`}
                      >
                        {category}
                      </button>
                    )
                  })}
                </div>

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
                  <Sparkles
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-amber-200/70"
                  />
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
                    placeholder="Search greetings or pick a mood..."
                    value={dropdownOpen ? searchQuery : signOff}
                    onFocus={() => {
                      if (dropdownOpen) return
                      const currentIdx = Math.max(
                        0,
                        filteredSignOffs.indexOf(signOff)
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
                          filteredSignOffs.indexOf(signOff)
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
                    className="h-11 rounded-xl border-white/15 bg-white/[0.04] pr-12 pl-10 text-base text-white placeholder:text-zinc-500 transition-all hover:border-white/25 hover:bg-white/[0.06] focus-visible:border-amber-200/60 focus-visible:bg-white/[0.08] focus-visible:ring-4 focus-visible:ring-amber-200/15 desktop:h-12 desktop:rounded-2xl desktop:pr-14 desktop:text-lg dark:bg-white/[0.04]"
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
                    className="absolute top-1/2 right-0.5 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-zinc-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 desktop:right-1"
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
                      className="absolute z-50 mt-2 max-h-52 w-full overflow-y-auto overscroll-contain rounded-xl border border-white/15 bg-zinc-900/95 p-1.5 shadow-2xl backdrop-blur-xl desktop:max-h-60 desktop:rounded-2xl"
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
                            <div className="px-3 py-1 font-sans text-[11px] font-semibold tracking-wider text-amber-200/75 uppercase">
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
                                    className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors desktop:min-h-0 desktop:rounded-xl desktop:px-3.5 desktop:py-2 desktop:text-base ${
                                      isHighlighted
                                        ? "bg-white/10 text-white"
                                        : isSelected
                                          ? "bg-amber-200/10 text-amber-200"
                                          : "text-zinc-300"
                                    }`}
                                  >
                                    <span>{option}</span>
                                    {isSelected && (
                                      <Check
                                        aria-hidden="true"
                                        className="size-4 shrink-0 text-amber-200"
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
            </FieldGroup>

            {/* Live festive card preview */}
            <div
              className={`rounded-xl border px-4 py-3.5 transition-all desktop:rounded-2xl desktop:px-5 desktop:py-4 ${
                trimmedTo
                  ? "border-amber-200/25 bg-gradient-to-b from-amber-200/[0.08] via-white/[0.03] to-emerald-400/[0.04]"
                  : "border-dashed border-white/10 bg-white/[0.02]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-[11px] font-semibold tracking-wider text-amber-200/75 uppercase">
                  Card Preview
                </span>
                {trimmedTo && (
                  <button
                    type="button"
                    onClick={handlePreviewLink}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 font-sans text-xs font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60"
                  >
                    <span>Open preview</span>
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </button>
                )}
              </div>

              {trimmedTo ? (
                <div className="mt-2 text-center">
                  <p className="text-xs text-amber-300" aria-hidden="true">
                    ★
                  </p>
                  <p className="break-words text-lg font-bold text-white desktop:text-2xl">
                    Merry Christmas, {trimmedTo}
                  </p>
                  {trimmedFrom && (
                    <p className="mt-1 break-words text-sm text-zinc-300 desktop:text-base">
                      {signOff} {trimmedFrom}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-center font-sans text-xs text-zinc-500 desktop:text-sm">
                  Enter a recipient name above to preview their personalized card
                </p>
              )}
            </div>

            {fallbackUrl && (
              <div className="grid gap-1.5 rounded-xl border border-amber-200/30 bg-amber-200/5 p-3">
                <Label
                  htmlFor="share-fallback-url"
                  className="font-sans text-xs font-medium text-amber-200"
                >
                  Copy your link manually:
                </Label>
                <Input
                  id="share-fallback-url"
                  readOnly
                  value={fallbackUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="h-10 rounded-lg border-white/15 bg-black/50 px-3 font-mono text-xs text-white"
                />
              </div>
            )}

            <div className="flex flex-col gap-2.5 desktop:flex-row">
              <Button
                type="submit"
                disabled={!trimmedTo}
                className={`min-h-11 h-12 flex-1 cursor-pointer rounded-xl text-base font-bold transition-all disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none desktop:h-13 desktop:rounded-2xl desktop:text-lg ${
                  copied
                    ? "bg-emerald-400 text-zinc-950 shadow-[0_6px_24px_-6px_rgba(52,211,153,0.45)] hover:bg-emerald-300"
                    : "bg-gradient-to-b from-amber-100 to-amber-200 text-zinc-950 shadow-[0_6px_24px_-6px_rgba(255,217,138,0.45)] hover:from-white hover:to-amber-100"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="size-4 desktop:size-5" aria-hidden="true" />
                    <span>Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-4 desktop:size-5" aria-hidden="true" />
                    <span>Copy Share Link</span>
                  </>
                )}
              </Button>
              {canNativeShare && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={!trimmedTo}
                  onClick={handleNativeShare}
                  className="min-h-11 h-12 cursor-pointer rounded-xl border-white/15 bg-white/[0.05] px-5 text-base font-semibold text-white hover:border-white/25 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 desktop:h-13 desktop:rounded-2xl desktop:text-lg"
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
