export function generateSecureToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

export async function timingSafeStringEqual(
  a: string,
  b: string
): Promise<boolean> {
  const encoder = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(hashA, hashB);
}

export async function hashIpAddress(
  ip: string,
  secret: string
): Promise<string> {
  return sha256Hex(`${secret}:ip:${ip}`);
}

/**
 * Prevents Open Redirect attacks in OAuth returnTo flows.
 * Only permits same-origin relative paths starting with a single `/`.
 */
export function sanitizeReturnPath(
  input: string | undefined | null,
  fallback = "/dashboard"
): string {
  if (!input) return fallback;
  const trimmed = input.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.startsWith("/api/")
  ) {
    return fallback;
  }
  return trimmed;
}
