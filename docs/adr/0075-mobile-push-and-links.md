# 0075. Push notifications and links in the mobile app

- Status: accepted (2026-12-15)
- Date: 2026-12-15

## Context

The server already sends Web Push (RFC 8030, encrypted per RFC 8291 and signed with its VAPID
key per RFC 8292) to the browsers people allow: `POST /api/me/push-subscriptions` stores any
https endpoint, the sender reaches it through the egress client (public addresses, https
only), and a subscription ends with the session that made it. The payload is
`{title, body, url, tag, channel_id}`.

On Android the usual route is Firebase Cloud Messaging: a Google service, a Google project
per publisher and Google's library in the app. That would make every self-hosted server
depend on one vendor's push relay and the publisher's account, contrary to the project's
rule that nothing calls out to a third party by default. A web view's own Web Push does not
work while the app is closed.

The app also needs a way to be opened at a page: from a notification, from the desktop app's
`cenacle://open/…` links and from a link someone shares. Verified https App Links need a file
on the server's domain naming the app's signing key, which a self-hosted server on any domain
cannot be expected to serve.

## Decisions

1. **Push through UnifiedPush, no Firebase.** The app uses the UnifiedPush connector library
   (Apache-2.0) and the distributor people have on their phone (ntfy, a self-hosted one, or a
   distributor that relays through Google's service for those who want that). The distributor
   gives the app a Web Push endpoint; the app subscribes it with the server's existing push API
   and the server's VAPID key (from `GET /api/me/notifications`), so **the server needs no
   code change and keeps no Google credentials**; its administrator turns web push on
   (`CENACLE_WEB_PUSH=true`), without which the server offers no key and the app no push. Messages arrive end-to-end encrypted to keys only
   the app holds; the distributor sees ciphertext.
2. **The app subscribes once per session and server,** after the user has signed in and the
   web app has loaded, with the session's token as `Authorization: Bearer`, which the server's
   cross-site checks do not apply to. Android 13 and later ask for the notification permission
   once, when a distributor is present; with no distributor the app does not ask and works
   without push.
3. **Notifications open only the server's own pages.** The payload's `url` is used when it is a
   page of the server that sent it; anything else, and the server's `/api` and `/ws` paths
   (decoded as the server would), opens the server's home page. Titles and bodies are clipped.
4. **The app turns the push setting on once.** The person's "notify me when Cenacle is
   closed" setting is off until turned on, and its switch needs the browser's Push API, which
   a web view lacks, so the app never shows it. Allowing the app's notifications is the
   choice: the first time the phone subscribes to a server, the app turns that setting on
   (the server's own settings, `push` only). Once per server and install, so turning it off
   later in a browser is respected.
5. **A backgrounded app is away.** The server sends push only to people who are not
   connected, and a phone keeps a backgrounded web view's WebSocket open. In the app the web
   client closes its connection when the page is hidden and resumes from its last event when
   shown (`closeWhenHidden`); browsers keep theirs, as their notifications need it.
6. **Links use the desktop app's scheme.** `cenacle://open/<path>[?server=<host>]` opens a page
   of a known server (the active one when `server` is missing), `cenacle://servers` the
   pairing page. Links never reach `/api` or `/ws`, never another host, and never a server the
   app has not been paired with. No https App Links.

## Consequences

- People who want push install a UnifiedPush distributor once; organizations can run their own
  (ntfy is self-hosted, Apache-2.0/GPL-2.0, run as a separate service). Without one the app
  still works, with notifications only while it is open.
- Delivery is as reliable as the distributor; Android's battery saving can delay it on some
  phones, which the distributors document.
- An optional push proxy for Firebase can be added later without changing the server's API.
