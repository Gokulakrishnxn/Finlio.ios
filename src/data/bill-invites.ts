// Join links for shared bills. A link carries a token from Supabase
// (create_invite); opening it shows the bill (invite_preview) and, once the
// friend signs in, links their account to their name on it (join_bill).
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/data/auth-store';
import { syncNow } from '@/data/cloud-sync';
import type { SplitGroup } from '@/lib/split';
import { getSupabase } from '@/lib/supabase';

export type InvitePreview = {
  billId: string;
  billName: string;
  kind: string;
  ownerName: string;
  /** The signed-in user is already on the bill. */
  joined: boolean;
  people: { id: string; name: string; taken: boolean }[];
};

/** Where join links point: the hosted web app if set, else this web app or the Finlio app. */
export function joinUrl(token: string): string {
  const web = process.env.EXPO_PUBLIC_WEB_URL?.replace(/\/+$/, '');
  if (web) return `${web}/join/${token}`;
  if (Platform.OS === 'web') return `${window.location.origin}/join/${token}`;
  return Linking.createURL(`join/${token}`);
}

const tokens = new Map<string, string>();

/** The bill's join link, or null when it isn't shared through the cloud. */
export async function inviteLink(group: SplitGroup): Promise<string | null> {
  if (!group.ownerId) return null;
  const cached = tokens.get(group.id);
  if (cached) return joinUrl(cached);
  const supabase = await getSupabase();
  if (!supabase) return null;
  // A bill made a moment ago may still be uploading.
  await syncNow();
  const { data, error } = await supabase.rpc('create_invite', { bid: group.id });
  if (error || typeof data !== 'string') return null;
  tokens.set(group.id, data);
  return joinUrl(data);
}

/** The join link for an invite being drafted; undefined until it loads or if there is none. */
export function useJoinLink(group: SplitGroup | undefined): string | undefined {
  const { userId } = useAuth();
  const [link, setLink] = useState<{ billId: string; url: string }>();
  const billId = group?.id;
  const shared = Boolean(userId && group?.ownerId);
  useEffect(() => {
    if (!group || !shared) return;
    let live = true;
    void inviteLink(group).then((url) => {
      if (live && url) setLink({ billId: group.id, url });
    });
    return () => {
      live = false;
    };
    // Only refetch for another bill or account, not on every change to the bill.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billId, shared]);
  return shared && link && link.billId === billId ? link.url : undefined;
}

/** What a join link shows, or null if it has expired or the bill was deleted. */
export async function previewInvite(token: string): Promise<InvitePreview | null> {
  const supabase = await getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('invite_preview', { tok: token });
  if (error) throw error;
  if (!data) return null;
  const raw = data as {
    bill_id: string;
    bill_name: string;
    kind: string;
    owner_name: string;
    joined: boolean;
    people: InvitePreview['people'];
  };
  return {
    billId: raw.bill_id,
    billName: raw.bill_name,
    kind: raw.kind,
    ownerName: raw.owner_name,
    joined: raw.joined,
    people: raw.people,
  };
}

/** Joins the bill as `memberId`, or as a new person. Returns the bill id, or an error. */
export async function joinBill(
  token: string,
  memberId: string | null,
): Promise<{ billId: string } | { error: string }> {
  const supabase = await getSupabase();
  if (!supabase) return { error: 'Cloud sync isn’t set up in this build.' };
  const { data, error } = await supabase.rpc('join_bill', {
    tok: token,
    member_id: memberId,
  });
  if (error) {
    if (error.code === '23505') return { error: 'Someone already joined as that person.' };
    if (error.code === 'P0002') return { error: 'This invite link has expired.' };
    return { error: error.message || 'Couldn’t join the bill.' };
  }
  await syncNow();
  return { billId: data as string };
}
