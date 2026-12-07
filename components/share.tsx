"use client"

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react"
import { Check, ChevronDown, Mail } from "lucide-react"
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
} from "@/lib/greeting"

const EMAIL_COOLDOWN_MS = 60_000
const SESSION_COOLDOWN_KEY = "festive_email_cooldown_session"

function getStoredCooldownUntil(nameKey: string): number {
  if (typeof window === "undefined") return 0
  try {
    const sessionUntil = Number(
      window.sessionStorage.getItem(SESSION_COOLDOWN_KEY) ?? "0"
    )
    const nameUntil = nameKey
      ? Number(
          window.sessionStorage.getItem(
            `festive_email_cooldown_name:${nameKey}`
          ) ?? "0"
        )
      : 0
    return Math.max(
      Number.isFinite(sessionUntil) ? sessionUntil : 0,
      Number.isFinite(nameUntil) ? nameUntil : 0
    )
  } catch {
    return 0
  }
}

function storeCooldownUntil(nameKey: string, expiresAt: number) {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(SESSION_COOLDOWN_KEY, String(expiresAt))
    if (nameKey) {
      window.sessionStorage.setItem(
        `festive_email_cooldown_name:${nameKey}`,
        String(expiresAt)
      )
    }
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
}

type ShareGreetingProps = {
  defaultFrom: string
}

export function ShareGreeting({ defaultFrom }: ShareGreetingProps) {
  const [open, setOpen] = useState(false)
  const [toName, setToName] = useState("")
  const [recipientName, setRecipientName] = useState("")
  const [fromName, setFromName] = useState(defaultFrom)
  const [signOff, setSignOff] = useState<string>(GREETING_SIGNOFFS[0])
  const [searchQuery, setSearchQuery] = useState("")
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [copied, setCopied] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [emailError, setEmailError] = useState("")
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [now, setNow] = useState(0)
  const optionRefs = useRef<(HTMLLIElement | null)[]>([])
  const shouldScrollRef = useRef(false)

  const trimmedToInput = toName.trim()
  const isEmailRecipient = trimmedToInput.includes("@")
  const recipientDisplayName = isEmailRecipient
    ? recipientName.trim()
    : trimmedToInput
  const cooldownSeconds =
    cooldownUntil > now ? Math.ceil((cooldownUntil - now) / 1000) : 0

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

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return
    const interval = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= cooldownUntil) {
        window.clearInterval(interval)
      }
    }, 500)
    return () => window.clearInterval(interval)
  }, [cooldownUntil])

  function syncCooldown(nameForLimit: string) {
    const current = Date.now()
    setNow(current)
    setCooldownUntil(getStoredCooldownUntil(nameForLimit.trim().toLowerCase()))
  }

  function handleOpen() {
    setFromName(defaultFrom)
    setRecipientName("")
    setSearchQuery("")
    setDropdownOpen(false)
    setCopied(false)
    setSendingEmail(false)
    setEmailSent(false)
    setEmailError("")
    syncCooldown(defaultFrom)
    setOpen(true)
    posthog.capture("share_dialog_opened")
  }

  function selectSignOff(option: string) {
    posthog.capture("greeting_style_selected", { sign_off: option })
    setSignOff(option)
    setSearchQuery("")
    setDropdownOpen(false)
    setCopied(false)
    setEmailSent(false)
    setEmailError("")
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

  async function handleCopyLink() {
    const trimmedFrom = fromName.trim()
    if (!recipientDisplayName) return

    const slug = encodeGreetingSlug(recipientDisplayName, trimmedFrom, signOff)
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

  async function handleSendEmail() {
    const trimmedFrom = fromName.trim()
    const trimmedEmail = trimmedToInput
    if (!isEmailRecipient || !recipientDisplayName || sendingEmail) return

    const rateLimitName = (trimmedFrom || recipientDisplayName).toLowerCase()
    const current = Date.now()
    const storedUntil = getStoredCooldownUntil(rateLimitName)
    if (storedUntil > current) {
      setNow(current)
      setCooldownUntil(storedUntil)
      const waitSec = Math.ceil((storedUntil - current) / 1000)
      setEmailError(
        `You can only send 1 email per minute. Please wait ${waitSec}s.`
      )
      return
    }

    const slug = encodeGreetingSlug(recipientDisplayName, trimmedFrom, signOff)
    const shareUrl = `${window.location.origin}/${slug}`

    setSendingEmail(true)
    setEmailError("")
    setEmailSent(false)

    try {
      const response = await fetch("/api/send-greeting", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-POSTHOG-DISTINCT-ID": posthog.get_distinct_id(),
        },
        body: JSON.stringify({
          toEmail: trimmedEmail,
          toName: recipientDisplayName,
          fromName: trimmedFrom,
          signOff,
          shareUrl,
        }),
      })

      const data = (await response.json().catch(() => ({}))) as {
        error?: string
        retryAfterSeconds?: number
      }

      if (!response.ok) {
        posthog.capture("greeting_email_failed", {
          status: response.status,
          rate_limited: response.status === 429,
        })
        if (response.status === 429 && data.retryAfterSeconds) {
          const until = Date.now() + data.retryAfterSeconds * 1000
          storeCooldownUntil(rateLimitName, until)
          setNow(Date.now())
          setCooldownUntil(until)
        }
        setEmailError(data.error || "Failed to send email.")
        return
      }

      const until =
        Date.now() + (data.retryAfterSeconds ?? EMAIL_COOLDOWN_MS / 1000) * 1000
      storeCooldownUntil(rateLimitName, until)
      setNow(Date.now())
      setCooldownUntil(until)
      setEmailSent(true)
      window.setTimeout(() => setEmailSent(false), 3000)
    } catch (err) {
      console.error("Failed to send greeting email:", err)
      setEmailError("Network error while sending email. Please try again.")
    } finally {
      setSendingEmail(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!trimmedToInput || !recipientDisplayName) return
    if (isEmailRecipient) {
      await handleSendEmail()
    } else {
      await handleCopyLink()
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

          <form onSubmit={handleSubmit} className="relative grid gap-6">
            <DialogHeader className="gap-2">
              <DialogTitle
                className="text-4xl font-bold tracking-tight text-white"
                style={{ fontFamily: '"Comic Sans MS", "Comic Sans", cursive' }}
              >
                Share a tree
              </DialogTitle>
              <DialogDescription className="text-lg leading-relaxed text-zinc-400">
                Enter a name to copy a link, or an email address to send their
                Christmas card directly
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
                  placeholder="e.g. Alex or alex@example.com"
                  value={toName}
                  onChange={(e) => {
                    setToName(e.target.value)
                    setCopied(false)
                    setEmailSent(false)
                    setEmailError("")
                  }}
                  autoComplete="off"
                  autoFocus
                  className="h-14 rounded-2xl border-white/15 bg-white/[0.04] px-5 text-xl text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:text-xl dark:bg-white/[0.04]"
                />
              </Field>

              {isEmailRecipient && (
                <Field className="gap-2.5">
                  <Label
                    htmlFor="share-recipient-name"
                    className="text-lg font-medium text-zinc-300"
                  >
                    Their name
                  </Label>
                  <Input
                    id="share-recipient-name"
                    placeholder="e.g. Alex"
                    value={recipientName}
                    onChange={(e) => {
                      setRecipientName(e.target.value)
                      setCopied(false)
                      setEmailSent(false)
                      setEmailError("")
                    }}
                    autoComplete="off"
                    className="h-14 rounded-2xl border-white/15 bg-white/[0.04] px-5 text-xl text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:text-xl dark:bg-white/[0.04]"
                  />
                </Field>
              )}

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
                      className="absolute z-50 mt-2 max-h-64 w-full overflow-y-auto rounded-2xl border border-white/15 bg-zinc-900/95 p-1.5 shadow-2xl backdrop-blur-xl [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {filteredGroups.length === 0 ? (
                        <li className="px-4 py-3 text-base text-zinc-400">
                          No matching greetings
                        </li>
                      ) : (
                        filteredGroups.map((group, groupIndex) => (
                          <li
                            key={group.category}
                            role="presentation"
                            className={groupIndex > 0 ? "mt-1.5 border-t border-white/10 pt-1.5" : ""}
                          >
                            <div className="px-3 py-1 text-xs font-semibold tracking-wider text-amber-200/75 uppercase">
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
                                      <Check className="size-4 shrink-0 text-amber-200" />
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
                    setEmailSent(false)
                    setEmailError("")
                    syncCooldown(e.target.value)
                  }}
                  autoComplete="off"
                  className="h-14 rounded-2xl border-white/15 bg-white/[0.04] px-5 text-xl text-white placeholder:text-zinc-500 transition-all focus-visible:border-amber-200/60 focus-visible:bg-white/[0.07] focus-visible:ring-4 focus-visible:ring-amber-200/15 md:text-xl dark:bg-white/[0.04]"
                />
              </Field>
            </FieldGroup>

            {recipientDisplayName && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-center">
                <p className="text-2xl font-bold text-white">
                  Merry Christmas, {recipientDisplayName}
                </p>
                {fromName.trim() && (
                  <p className="mt-1 text-lg text-zinc-300">
                    {signOff} {fromName.trim()}
                  </p>
                )}
                {isEmailRecipient && (
                  <p className="mt-2 flex items-center justify-center gap-1.5 text-sm text-amber-200/80">
                    <Mail className="size-3.5" />
                    <span>Will email {trimmedToInput}</span>
                  </p>
                )}
              </div>
            )}

            {emailError && (
              <p
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-center text-base text-red-400"
              >
                {emailError}
              </p>
            )}

            {isEmailRecipient ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Button
                  type="submit"
                  disabled={
                    !trimmedToInput ||
                    !recipientDisplayName ||
                    sendingEmail ||
                    cooldownSeconds > 0
                  }
                  className="h-14 w-full cursor-pointer rounded-2xl bg-white text-xl font-bold text-black transition-all hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Mail className="size-5" />
                  {sendingEmail
                    ? "Sending..."
                    : emailSent
                      ? "Email Sent!"
                      : cooldownSeconds > 0
                        ? `Wait ${cooldownSeconds}s`
                        : "Send Email"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyLink}
                  disabled={!recipientDisplayName}
                  className="h-14 w-full cursor-pointer rounded-2xl border-white/20 bg-white/[0.06] text-xl font-bold text-white transition-all hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copied ? "Copied Link!" : "Copy Link"}
                </Button>
              </div>
            ) : (
              <Button
                type="submit"
                disabled={!trimmedToInput}
                className="h-14 w-full cursor-pointer rounded-2xl bg-white text-xl font-bold text-black transition-all hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {copied ? "Copied Link!" : "Copy Share Link"}
              </Button>
            )}
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
