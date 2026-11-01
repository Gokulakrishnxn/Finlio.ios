// Reads bank alert emails through the Gmail REST API. Only the message text
// is fetched; parsing happens on the device like pasted SMS.

const API = 'https://gmail.googleapis.com/gmail/v1/users/me';

/** Read-only Gmail access; Google classifies it as a restricted scope. */
export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

/** How far back the first sync looks. */
export const FIRST_SYNC_DAYS = 30;
const MAX_MESSAGES = 50;

export type BankEmail = {
  /** Gmail message id; doubles as a duplicate key when the alert has no bank reference. */
  id: string;
  text: string;
  receivedAt: string;
};

type Part = {
  mimeType?: string;
  body?: { data?: string };
  parts?: Part[];
};

type GmailMessage = { id: string; internalDate?: string; payload?: Part };

/** Search for transaction alerts, skipping Gmail's Promotions tab. */
export function buildQuery(since: Date | null, now = new Date()): string {
  const words = '(debited OR spent OR withdrawn OR "transaction alert" OR "UPI txn" OR "has been used")';
  const window = since
    ? `after:${Math.floor(since.getTime() / 1000)}`
    : `after:${Math.floor(now.getTime() / 1000) - FIRST_SYNC_DAYS * 86400}`;
  return `${words} ${window} -category:promotions -category:social`;
}

/** Gmail bodies are base64url; decode to a UTF-8 string. */
export function decodeBase64Url(data: string): string {
  const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
  // Bytes → %XX → UTF-8; avoids depending on TextDecoder in the JS engine.
  let escaped = '';
  for (let i = 0; i < binary.length; i++) {
    escaped += `%${binary.charCodeAt(i).toString(16).padStart(2, '0')}`;
  }
  try {
    return decodeURIComponent(escaped);
  } catch {
    return binary; // not valid UTF-8 (e.g. Latin-1); the ASCII parts still parse
  }
}

const ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  rs: '₹',
};

export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d|table)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match);
}

// Footers repeat safety advice ("never share your OTP") and offers that the
// parser would read as an OTP or promotion, so keep only the alert itself.
const FOOTER = /\b(warm regards|regards|disclaimer|never share|do not share|please do not reply|this is an? (?:system|auto(?:matically)?)[- ]generated|for any (?:queries|assistance|clarification))\b/i;
const MAX_ALERT_LENGTH = 700;

export function alertText(raw: string): string {
  const text = raw.replace(/[ \t\r\f\v]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  const footer = text.search(FOOTER);
  return (footer > 0 ? text.slice(0, footer) : text).slice(0, MAX_ALERT_LENGTH).trim();
}

/** Picks the readable body: text/plain if the email has one, else its HTML. */
export function bodyText(part: Part | undefined): string {
  if (!part) return '';
  const find = (p: Part, type: string): string | undefined => {
    if (p.mimeType === type && p.body?.data) return decodeBase64Url(p.body.data);
    for (const child of p.parts ?? []) {
      const found = find(child, type);
      if (found) return found;
    }
    return undefined;
  };
  const plain = find(part, 'text/plain');
  if (plain?.trim()) return plain;
  const html = find(part, 'text/html');
  return html ? htmlToText(html) : '';
}

export class GmailAuthError extends Error {}

async function get<T>(path: string, accessToken: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (res.status === 401 || res.status === 403) throw new GmailAuthError(`Gmail ${res.status}`);
  if (!res.ok) throw new Error(`Gmail request failed (${res.status})`);
  return (await res.json()) as T;
}

/** Newest-first bank alert emails received since `since` (or the last 30 days). */
export async function fetchBankEmails(accessToken: string, since: Date | null): Promise<BankEmail[]> {
  const q = encodeURIComponent(buildQuery(since));
  const list = await get<{ messages?: { id: string }[] }>(
    `/messages?q=${q}&maxResults=${MAX_MESSAGES}`,
    accessToken,
  );
  const ids = (list.messages ?? []).map((m) => m.id);

  // A few requests at a time keeps well inside Gmail's per-user rate limit.
  const emails: BankEmail[] = [];
  for (let i = 0; i < ids.length; i += 5) {
    const batch = await Promise.all(
      ids.slice(i, i + 5).map((id) => get<GmailMessage>(`/messages/${id}?format=full`, accessToken)),
    );
    for (const message of batch) {
      const text = alertText(bodyText(message.payload));
      if (!text) continue;
      emails.push({
        id: message.id,
        text,
        receivedAt: new Date(Number(message.internalDate ?? Date.now())).toISOString(),
      });
    }
  }
  return emails;
}
