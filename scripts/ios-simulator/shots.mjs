// SPDX-License-Identifier: AGPL-3.0-only
// Signs in to a Cenacle server in Safari on an iPhone simulator and takes the
// device's screenshots: the real iOS Safari, which Playwright's WebKit only
// approximates (safe areas, the keyboard, iOS fonts). Run on a Mac by
// .github/workflows/ios-simulator.yml; it drives Safari through Apple's own
// safaridriver (W3C WebDriver), so it needs no packages.
//
// Environment: CENACLE_URL (the server's address), CENACLE_EMAIL and
// CENACLE_PASSWORD (an account kept for this, with two-step verification),
// CENACLE_TOTP (its authenticator key), DEVICE (the booted simulator's UDID),
// DRIVER (safaridriver's address) and OUT (the folder for the screenshots).
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const env = (name) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
};
const server = new URL(env('CENACLE_URL'));
const device = env('DEVICE');
const driver = process.env.DRIVER ?? 'http://127.0.0.1:4444';
const out = process.env.OUT ?? 'shots';
mkdirSync(out, { recursive: true });

/** The authenticator's current code (RFC 6238: SHA-1, 30 s, 6 digits). */
function totp(base32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of base32.replace(/[\s=]/g, '').toUpperCase()) {
    const i = alphabet.indexOf(c);
    if (i < 0) throw new Error('the authenticator key is not base32');
    bits += i.toString(2).padStart(5, '0');
  }
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const h = crypto.createHmac('sha1', key).update(counter).digest();
  const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One WebDriver command; its value, or an error with the driver's message. */
async function wd(method, path, body) {
  const res = await fetch(driver + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path}: ${json.value?.message ?? res.status}`);
  return json.value;
}

const session = await wd('POST', '/session', {
  capabilities: {
    alwaysMatch: {
      browserName: 'safari',
      platformName: 'iOS',
      'safari:useSimulator': true,
      'safari:deviceUDID': device,
    },
  },
});
const s = `/session/${session.sessionId}`;
const ELEMENT = 'element-6066-11e4-a52f-4f8b8b8e4e3a';

/** The first element matching a CSS selector, waiting for it. */
async function find(css, timeout = 30_000) {
  const end = Date.now() + timeout;
  for (;;) {
    try {
      const found = await wd('POST', `${s}/element`, { using: 'css selector', value: css });
      // W3C names the key element-6066-11e4-a52f-4f8b8b8e4e3a; older drivers use ELEMENT.
      const id = found[ELEMENT] ?? found.ELEMENT ?? Object.values(found)[0];
      if (typeof id !== 'string') throw new Error(`no element id in ${JSON.stringify(found)}`);
      return id;
    } catch (e) {
      if (Date.now() > end) throw new Error(`${css} did not appear: ${e.message}`);
      await sleep(500);
    }
  }
}
const click = async (css) => wd('POST', `${s}/element/${await find(css)}/click`, {});
const type = async (css, text) => wd('POST', `${s}/element/${await find(css)}/value`, { text });
const url = async () => new URL(await wd('GET', `${s}/url`));
/** Fills the fields (CSS selector to value) and sends the form that holds the first one. */
const submit = async (form, values) =>
  wd('POST', `${s}/execute/sync`, {
    script: `const [form, values] = arguments;
      for (const [css, value] of Object.entries(values)) document.querySelector(css).value = value;
      document.querySelector(form).form.requestSubmit();`,
    args: [form, values],
  });
async function waitFor(test, what, timeout = 30_000) {
  const end = Date.now() + timeout;
  while (!(await test())) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await sleep(500);
  }
}

/** The whole device's screen, status bar and home indicator included. */
let n = 0;
function shot(name) {
  n += 1;
  const file = join(out, `${String(n).padStart(2, '0')}-${name}.png`);
  execFileSync('xcrun', ['simctl', 'io', device, 'screenshot', file], { stdio: 'ignore' });
  console.log(file);
}
/** The page as Safari renders it, for when the device screenshot is not enough. */
async function pageShot(name) {
  const png = await wd('GET', `${s}/screenshot`);
  writeFileSync(join(out, `page-${name}.png`), Buffer.from(png, 'base64'));
}
const appearance = (mode) =>
  execFileSync('xcrun', ['simctl', 'ui', device, 'appearance', mode], { stdio: 'ignore' });

try {
  appearance('light');
  await wd('POST', `${s}/url`, { url: server.href });
  await find('[data-testid="signin-continue"]');
  await sleep(1500);
  shot('sign-in');

  // Cenacle ID: address and password, then the authenticator's code. The
  // button is a link; open it directly (a synthesized tap can land on
  // Safari's own first-run tip instead).
  const next = await wd(
    'GET',
    `${s}/element/${await find('[data-testid="signin-continue"]')}/property/href`,
  );
  await wd('POST', `${s}/url`, { url: next });
  await find('#email');
  // The password goes only to this deployment's own Cenacle ID: the server's
  // host or a sibling of it (id.example.com next to chat.example.com).
  const id = (await url()).host;
  const parent = server.hostname.split('.').slice(1).join('.');
  if (
    (await url()).protocol !== 'https:' ||
    !(id === server.host || (parent.includes('.') && id.endsWith(`.${parent}`)))
  ) {
    throw new Error(`the sign-in page is not this server's Cenacle ID: ${id}`);
  }
  await sleep(1000);
  shot('cenacle-id');
  // Synthesized taps and keys do not reliably reach the page on the runner's
  // simulator, so the forms are filled and sent by script; the values go as
  // arguments and never into a log.
  await submit('#email', { '#email': env('CENACLE_EMAIL'), '#password': env('CENACLE_PASSWORD') });
  await find('#code');
  await submit('#code', { '#code': totp(env('CENACLE_TOTP')) });
  await waitFor(async () => (await url()).host === server.host, 'the return to the server');

  // The app: a channel, then writing a message with the keyboard up.
  await find('footer textarea', 60_000);
  await sleep(3000);
  shot('channel');
  await pageShot('channel');
  await click('footer textarea');
  await sleep(2000);
  shot('composer-keyboard');
  await type('footer textarea', 'iPhone Safari');
  await sleep(1000);
  shot('composer-typed');

  appearance('dark');
  await wd('POST', `${s}/refresh`, {});
  await find('footer textarea', 60_000);
  await sleep(3000);
  shot('channel-dark');
} catch (e) {
  // Where it stopped, without the query (it holds the sign-in's state).
  shot('failure');
  const at = await url().catch(() => undefined);
  console.error(`stopped at ${at ? at.origin + at.pathname : 'an unknown page'}`);
  throw e;
} finally {
  appearance('light');
  await wd('DELETE', s).catch(() => undefined);
}
