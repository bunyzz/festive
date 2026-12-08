export type GreetingCategory = {
  category: string;
  options: readonly string[];
};

export const GREETING_SIGNOFF_CATEGORIES: readonly GreetingCategory[] = [
  {
    category: "Classic",
    options: [
      "From",
      "Warm wishes from",
      "Best wishes from",
      "Warmest wishes from",
      "Season's greetings from",
      "Happy Holidays from",
      "All the best from",
      "Peace & joy from",
    ],
  },
  {
    category: "Sweet",
    options: [
      "Love from",
      "With love from",
      "Lots of love from",
      "Big hugs from",
      "Snowy hugs from",
      "Thinking of you, from",
      "Your friend,",
    ],
  },
  {
    category: "Festive",
    options: [
      "Merry wishes from",
      "Joyful wishes from",
      "Festive cheer from",
      "Cheers from",
      "Ho ho ho, from",
      "Sending cheer from",
      "Your Secret Santa,",
    ],
  },
  {
    category: "Funny",
    options: [
      "Sent instead of an actual gift, from",
      "I didn't buy you a present, love",
      "Regifted with love from",
      "Please pretend this is expensive, from",
      "Your favourite problem,",
      "Powered by mince pies,",
      "Currently hiding from family,",
      "Officially on the naughty list,",
      "Santa's least favourite helper,",
      "Still waiting on my gift from you,",
      "No coal this year, from",
      "Festively unhinged,",
      "Sleighing it, from",
      "100% recycled Christmas spirit, from",
      "Sent from the snack table, by",
    ],
  },
  {
    category: "Rude",
    options: [
      "Bah humbug, from",
      "I only sent this because I had to,",
      "Don't get used to this, from",
      "You're lucky you even got a link, from",
      "Reluctantly from",
      "Barely tolerating you this holiday,",
      "Enjoy your lump of coal, from",
      "Merry whatever, from",
      "Zero effort, maximum vibes, from",
      "Still not buying you a present,",
      "Grudgingly yours,",
      "Do not reply to this, from",
    ],
  },
] as const;

export const GREETING_SIGNOFFS: readonly string[] =
  GREETING_SIGNOFF_CATEGORIES.flatMap((group) => group.options);

export type DecodedGreeting = {
  datetime: string;
  name: string;
  signOff: string;
  from: string;
};

export const MAX_NAME_LENGTH = 96;

export function normalizeSpaces(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function obfuscateSlug(value: string): string {
  const chars = value.split("").reverse();
  if (chars.length > 7) {
    [chars[2], chars[7]] = [chars[7], chars[2]];
  }
  if (chars.length > 3) {
    [chars[3], chars[0]] = [chars[0], chars[3]];
  }
  return chars.join("");
}

function deobfuscateSlug(value: string): string {
  const chars = value.split("");
  if (chars.length > 3) {
    [chars[3], chars[0]] = [chars[0], chars[3]];
  }
  if (chars.length > 7) {
    [chars[2], chars[7]] = [chars[7], chars[2]];
  }
  return chars.reverse().join("");
}

export function encodeGreetingSlug(
  name: string,
  from = "",
  signOff = "From",
  date = new Date()
): string {
  const trimmedName = normalizeSpaces(name).slice(
    0,
    MAX_NAME_LENGTH
  );
  const trimmedFrom = normalizeSpaces(from).slice(
    0,
    MAX_NAME_LENGTH
  );
  const trimmedSignOff = normalizeSpaces(signOff) || "From";

  const payload = trimmedFrom
    ? `${date.toISOString()}|${trimmedName}|${trimmedSignOff}|${trimmedFrom}`
    : `${date.toISOString()}|${trimmedName}`;

  const bytes = new TextEncoder().encode(payload);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const base64Url = btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  return obfuscateSlug(base64Url);
}

export function decodeGreetingSlug(slug: string): DecodedGreeting | null {
  if (!slug) return null;

  try {
    const restored = deobfuscateSlug(decodeURIComponent(slug));
    const normalized = restored
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    const padded =
      normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const payload = new TextDecoder().decode(bytes);

    const parts = payload.split("|");
    if (parts.length < 2) return null;

    const datetime = parts[0];
    const name = normalizeSpaces(parts[1]);
    if (!name) return null;

    if (parts.length === 2) {
      return { datetime, name, signOff: "", from: "" };
    }

    if (parts.length === 3) {
      return { datetime, name, signOff: "From", from: normalizeSpaces(parts[2]) };
    }

    const signOff = normalizeSpaces(parts[2]) || "From";
    const from = normalizeSpaces(parts.slice(3).join("|"));
    return { datetime, name, signOff, from };
  } catch {
    return null;
  }
}
