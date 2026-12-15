// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from 'vitest';
import { detectMobile } from './mobile';

describe('detectMobile', () => {
  it('reads the version the app adds to its user agent', () => {
    expect(
      detectMobile(
        'Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36 CenacleMobile/1.1.0',
      ),
    ).toEqual({ version: '1.1.0' });
  });

  it('is undefined in a browser', () => {
    expect(
      detectMobile('Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36'),
    ).toBeUndefined();
    expect(detectMobile('XCenacleMobile/1.0')).toBeUndefined();
  });
});
