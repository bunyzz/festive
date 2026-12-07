export function encodeGreetingSlug(name: string, date = new Date()): string {
  const payload = `${date.toISOString()}|${name}`;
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

export function decodeGreetingSlug(
  slug: string
): { datetime: string; name: string } | null {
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

    const separatorIndex = payload.indexOf("|");
    if (separatorIndex === -1) return null;

    const datetime = payload.slice(0, separatorIndex);
    const name = payload.slice(separatorIndex + 1).trim();
    if (!name) return null;

    return { datetime, name };
  } catch {
    return null;
  }
}
