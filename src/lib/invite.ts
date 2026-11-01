// The note a person shares when they invite someone onto a split bill.
// Finlio has no server, so this is only text for the share sheet.
import { cleanName } from '@/lib/split';

/** First word of a name, for a greeting. */
export function givenName(name: string): string {
  return cleanName(name).split(' ')[0] ?? '';
}

function senderName(fromName: string): string {
  const name = givenName(fromName);
  return name.toLowerCase() === 'you' ? '' : name;
}

function quotedBill(billName: string): string | null {
  const bill = cleanName(billName);
  return bill ? `“${bill}”` : null;
}

function introLine(from: string, bill: string | null, personal: boolean): string {
  if (personal) {
    const what = bill ?? 'a split bill';
    return from ? `${from} added you to ${what} on Finlio.` : `You’re added to ${what} on Finlio.`;
  }
  if (bill) {
    return from ? `${from} started a split on Finlio: ${bill}.` : `I started a split on Finlio: ${bill}.`;
  }
  return from ? `${from} started a split bill on Finlio.` : 'I started a split bill on Finlio.';
}

function togetherLine(friendCount: number, personal: boolean): string | null {
  if (personal) {
    const others = Math.max(0, friendCount - 1);
    if (others === 0) return 'It’s just the two of us.';
    if (others === 1) return 'It’s me, you, and one other person.';
    return `It’s me, you, and ${others} other people.`;
  }
  if (friendCount <= 0) return null;
  if (friendCount === 1) return 'You’re in with me.';
  return `You’re in with me and ${friendCount} other people.`;
}

const SPEND =
  'I’ll add what we spend, and Finlio keeps who paid and who owes, so we can settle up without chasing receipts.';

export function inviteCopy(input: {
  fromName: string;
  billName: string;
  /** Set for a note addressed to one person. */
  toName?: string;
  /** People on the bill besides the sender. */
  friendCount: number;
}): { title: string; message: string } {
  const from = senderName(input.fromName);
  const bill = quotedBill(input.billName);
  const to = input.toName ? givenName(input.toName) : '';
  const personal = Boolean(to);
  const title = bill ? `You’re on ${bill}` : 'You’re on a Finlio split';
  const hello = to ? `Hey ${to} —` : 'Hey —';
  const detail = [togetherLine(input.friendCount, personal), SPEND].filter(Boolean).join(' ');
  const blocks = [
    hello,
    introLine(from, bill, personal),
    detail,
    personal ? 'Reply if you’re in.' : null,
    from ? `— ${from}` : null,
  ].filter((line): line is string => Boolean(line));
  return { title, message: blocks.join('\n\n') };
}

export type InviteRecipient = { name: string; phone?: string };

export type InviteDraft = {
  title: string;
  message: string;
  heading: string;
  recipients: InviteRecipient[];
};

/** A personal note for one recipient, or one note for the whole bill. */
export function draftInvite(input: {
  fromName: string;
  billName: string;
  friendCount: number;
  recipients: InviteRecipient[];
}): InviteDraft {
  const personal = input.recipients.length === 1 ? input.recipients[0] : undefined;
  const copy = inviteCopy({
    fromName: input.fromName,
    billName: input.billName,
    friendCount: input.friendCount,
    toName: personal?.name,
  });
  const to = personal ? givenName(personal.name) : '';
  return {
    ...copy,
    heading: to ? `Invite ${to}` : 'Invite everyone',
    recipients: input.recipients,
  };
}

/** Asks someone to pay their share, with a UPI link when the user has set a UPI ID. */
export function paymentRequest(input: {
  fromName: string;
  toName: string;
  billName: string;
  amount: string;
  upiId?: string;
  upiLink?: string;
}): string {
  const to = givenName(input.toName);
  const from = senderName(input.fromName);
  const bill = quotedBill(input.billName);
  return [
    to ? `Hey ${to} —` : 'Hey —',
    `Your share${bill ? ` for ${bill}` : ''} comes to ${input.amount}.`,
    input.upiId
      ? `You can pay me on UPI at ${input.upiId}${input.upiLink ? `, or tap: ${input.upiLink}` : '.'}`
      : null,
    'Thanks!',
    from ? `— ${from}` : null,
  ]
    .filter(Boolean)
    .join('\n\n');
}
