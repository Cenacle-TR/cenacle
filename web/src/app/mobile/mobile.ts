// SPDX-License-Identifier: AGPL-3.0-only

/**
 * The mobile app around this page, or undefined in a browser. The app's web
 * view adds `CenacleMobile/<version>` to its user agent; the pages get no
 * bridge into the app (ADR 0074). The server never trusts this: it lets the
 * app's sessions through because of how they were made, not because of it.
 */
export interface MobileApp {
  version: string;
}

export function detectMobile(userAgent: string): MobileApp | undefined {
  const m = /\bCenacleMobile\/(\d+(?:\.\d+)*)/.exec(userAgent);
  return m ? { version: m[1]! } : undefined;
}

export const mobile: MobileApp | undefined = detectMobile(globalThis.navigator?.userAgent ?? '');

/** Opens the app's pairing page, where people choose or add a server. */
export function changeServer(): void {
  window.location.href = 'cenacle://servers';
}
