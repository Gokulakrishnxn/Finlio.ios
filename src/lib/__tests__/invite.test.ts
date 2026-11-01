import { describe, expect, test } from '@jest/globals';

import { draftInvite, inviteCopy } from '../invite';
import { uniquePeople } from '../split';

const personal = `Hey Priya —

Nasara added you to “Goa Trip 2026” on Finlio.

It’s just the two of us. I’ll add what we spend, and Finlio keeps who paid and who owes, so we can settle up without chasing receipts.

Reply if you’re in.

— Nasara`;

describe('inviteCopy', () => {
  test('writes a personal note', () => {
    const invite = inviteCopy({
      fromName: 'Nasara Friday G.',
      toName: 'Priya Shah',
      billName: '  Goa Trip 2026 ',
      friendCount: 1,
    });
    expect(invite.title).toBe('You’re on “Goa Trip 2026”');
    expect(invite.message).toBe(personal);
    expect(invite.message).not.toMatch(/https?:/i);
  });

  test('counts the other people on a personal note', () => {
    const invite = inviteCopy({
      fromName: 'Nasara',
      toName: 'Priya',
      billName: 'Flat',
      friendCount: 4,
    });
    expect(invite.message).toContain('It’s me, you, and 3 other people.');
  });

  test('writes one note for the whole bill', () => {
    const invite = inviteCopy({
      fromName: 'Nasara',
      billName: 'Goa Trip 2026',
      friendCount: 3,
    });
    expect(invite.message).toContain('Hey —');
    expect(invite.message).toContain('Nasara started a split on Finlio: “Goa Trip 2026”.');
    expect(invite.message).toContain('You’re in with me and 3 other people.');
    expect(invite.message).not.toContain('Reply if you’re in.');
  });

  test('adds the join link when the bill is shared', () => {
    const invite = inviteCopy({
      fromName: 'Nasara',
      toName: 'Priya',
      billName: 'Flat',
      friendCount: 1,
      joinUrl: 'https://finlio.app/join/abc',
    });
    expect(invite.message).toContain(
      'Join the bill to see it and add expenses:\nhttps://finlio.app/join/abc',
    );
    expect(invite.message).not.toContain('Reply if you’re in.');
    expect(invite.message.endsWith('— Nasara')).toBe(true);
  });

  test('stays honest when the sender or bill has no name', () => {
    const invite = inviteCopy({ fromName: 'You', billName: '  ', friendCount: 1 });
    expect(invite.title).toBe('You’re on a Finlio split');
    expect(invite.message).toContain('I started a split bill on Finlio.');
    expect(invite.message).toContain('You’re in with me.');
    expect(invite.message).not.toMatch(/\n— /);
  });
});

describe('draftInvite', () => {
  test('addresses one person', () => {
    const draft = draftInvite({
      fromName: 'Nasara',
      billName: 'Goa',
      friendCount: 2,
      recipients: [{ name: 'Priya Shah', phone: '+91 98' }],
    });
    expect(draft.heading).toBe('Invite Priya');
    expect(draft.message).toContain('Hey Priya —');
    expect(draft.message).toContain('one other person');
  });

  test('addresses the group', () => {
    const draft = draftInvite({
      fromName: 'Nasara',
      billName: 'Goa',
      friendCount: 2,
      recipients: [{ name: 'Priya' }, { name: 'Amit' }],
    });
    expect(draft.heading).toBe('Invite everyone');
    expect(draft.message).toContain('Hey —');
  });
});

describe('uniquePeople', () => {
  test('skips blanks and names already on the bill', () => {
    expect(uniquePeople(['Ana'], [{ name: ' ana ' }, { name: 'Ben' }, { name: '  ' }])).toEqual([
      { name: 'Ben' },
    ]);
  });

  test('keeps a second person when the phone number differs', () => {
    expect(
      uniquePeople(
        [],
        [
          { name: 'Priya', phone: '+91 90000 11111' },
          { name: 'Priya', phone: '+91 90000 22222' },
        ],
      ),
    ).toEqual([
      { name: 'Priya', phone: '+91 90000 11111' },
      { name: 'Priya 2222', phone: '+91 90000 22222' },
    ]);
  });
});
