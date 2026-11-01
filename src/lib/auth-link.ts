// Reads the session (or the error) from a Supabase sign-in link's URL.

/** The values Supabase puts after `#` (or `?`) in a sign-in link. */
export function authLinkParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const query = url.split('?')[1]?.split('#')[0] ?? '';
  const hash = url.split('#')[1] ?? '';
  for (const part of [query, hash]) {
    for (const [key, value] of new URLSearchParams(part)) params[key] = value;
  }
  return params;
}
