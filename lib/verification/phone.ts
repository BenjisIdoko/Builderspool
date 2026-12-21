// A phone number as people type it: digits, spaces and dashes, with an optional leading +.
// Same rule the notification preferences form already uses. Returns the trimmed number, or null.
export function cleanPhone(raw: string): string | null {
  const trimmed = raw.trim();
  return /^\+?[\d\s-]{10,16}$/.test(trimmed) ? trimmed : null;
}
