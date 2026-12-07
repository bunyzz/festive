export const GREETING_SIGNOFFS = [
  "Love from",
  "From",
  "With love from",
  "Lots of love from",
  "Warm wishes from",
  "Best wishes from",
  "Warmest wishes from",
  "Season's greetings from",
  "Happy Holidays from",
  "Merry wishes from",
  "Joyful wishes from",
  "Festive cheer from",
  "Cheers from",
  "Ho ho ho, from",
  "Snowy hugs from",
  "Big hugs from",
  "Thinking of you, from",
  "Sending cheer from",
  "Peace & joy from",
  "All the best from",
  "Your friend,",
  "Your Secret Santa,",
] as const;

export type DecodedGreeting = {
  datetime: string;
  name: string;
  signOff: string;
  from: string;
};

export function encodeGreetingSlug(
  name: string,
  from = "",
  signOff = "From",
  date = new Date()
): string {
  const trimmedName = name.trim();
  const trimmedFrom = from.trim();
  const trimmedSignOff = signOff.trim() || "From";

  const payload = trimmedFrom
    ? `${date.toISOString()}|${trimmedName}|${trimmedSignOff}|${trimmedFrom}`
    : `${date.toISOString()}|${trimmedName}`;

  const bytes = new TextEncoder().encode(payload);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function decodeGreetingSlug(slug: string): DecodedGreeting | null {
  if (!slug) return null;

  try {
    const normalized = decodeURIComponent(slug)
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
    const name = parts[1].trim();
    if (!name) return null;

    if (parts.length === 2) {
      return { datetime, name, signOff: "", from: "" };
    }

    if (parts.length === 3) {
      return { datetime, name, signOff: "From", from: parts[2].trim() };
    }

    const signOff = parts[2].trim() || "From";
    const from = parts.slice(3).join("|").trim();
    return { datetime, name, signOff, from };
  } catch {
    return null;
  }
}
