import { describe, expect, test } from '@jest/globals';

import { authLinkParams } from '../auth-link';

describe('authLinkParams', () => {
  test('reads the session from the fragment', () => {
    expect(
      authLinkParams('finlio://account#access_token=abc&refresh_token=def&type=magiclink'),
    ).toMatchObject({ access_token: 'abc', refresh_token: 'def', type: 'magiclink' });
  });

  test('reads errors from the query or fragment', () => {
    expect(
      authLinkParams(
        'http://localhost:8082/account?error=access_denied#error_description=Email+link+is+invalid+or+has+expired',
      ),
    ).toMatchObject({
      error: 'access_denied',
      error_description: 'Email link is invalid or has expired',
    });
  });

  test('finds nothing in an ordinary URL', () => {
    expect(authLinkParams('http://localhost:8082/settings')).toEqual({});
  });
});
