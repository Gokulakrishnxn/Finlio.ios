import {
  Contact,
  ContactField,
  ContactsSortOrder,
  requestPermissionsAsync,
} from 'expo-contacts';
import { Platform } from 'react-native';

import { cleanName } from '@/lib/split';

export const contactsAvailable = Platform.OS === 'ios' || Platform.OS === 'android';

export type DeviceContact = { id: string; name: string; phone?: string };

export class ContactsAccessError extends Error {
  constructor() {
    super('Contacts access is off');
    this.name = 'ContactsAccessError';
  }
}

const FIELDS = [
  ContactField.FULL_NAME,
  ContactField.GIVEN_NAME,
  ContactField.FAMILY_NAME,
  ContactField.PHONES,
] as const;

function denied(error: unknown): boolean {
  const code =
    typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  const text = `${code} ${error instanceof Error ? error.message : String(error)}`;
  return /denied|permission|authorized|unauthorized/i.test(text);
}

function bestPhone(phones: { number?: string; label?: string }[]): string | undefined {
  const withNumber = phones.filter((phone) => phone.number?.trim());
  const mobile = withNumber.find((phone) => /mobile|cell|iphone/i.test(phone.label ?? ''));
  return (mobile ?? withNumber[0])?.number?.trim();
}

function contactName(
  item: { fullName: string | null; givenName: string | null; familyName: string | null },
  phone?: string,
): string {
  const full = cleanName(item.fullName ?? '');
  if (full) return full;
  const joined = cleanName([item.givenName, item.familyName].filter(Boolean).join(' '));
  return joined || (phone ? cleanName(phone) : '');
}

export async function readContacts(query: {
  name?: string;
  offset: number;
  limit: number;
}): Promise<{ people: DeviceContact[]; fetched: number; hasMore: boolean; limited: boolean }> {
  if (!contactsAvailable) throw new ContactsAccessError();
  let permission;
  try {
    permission = await requestPermissionsAsync();
  } catch (error) {
    if (denied(error)) throw new ContactsAccessError();
    throw error;
  }
  if (!permission.granted) throw new ContactsAccessError();

  const name = query.name?.trim();
  let details;
  try {
    details = await Contact.getAllDetails(FIELDS, {
      ...(name ? { name } : {}),
      offset: query.offset,
      limit: query.limit,
      sortOrder: ContactsSortOrder.GivenName,
    });
  } catch (error) {
    if (denied(error)) throw new ContactsAccessError();
    throw error;
  }

  const people: DeviceContact[] = [];
  const seen = new Set<string>();
  for (const item of details) {
    if (!item.id || seen.has(item.id)) continue;
    const phone = bestPhone(item.phones ?? []);
    const contact = contactName(item, phone);
    if (!contact) continue;
    seen.add(item.id);
    people.push({ id: item.id, name: contact, ...(phone ? { phone } : {}) });
  }
  return {
    people,
    fetched: details.length,
    hasMore: details.length === query.limit,
    limited: permission.accessPrivileges === 'limited',
  };
}

/** iOS 18 limited-access picker. Reloading contacts afterwards shows the new choice. */
export async function chooseSharedContacts(): Promise<'added' | 'cancelled' | 'unavailable'> {
  if (Platform.OS !== 'ios') return 'unavailable';
  try {
    const picked = await Contact.presentAccessPicker();
    return picked.length ? 'added' : 'cancelled';
  } catch {
    return 'unavailable';
  }
}
