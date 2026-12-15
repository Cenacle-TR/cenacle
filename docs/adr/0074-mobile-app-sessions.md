# 0074. The mobile app's sessions

- Status: accepted (2026-12-15)
- Date: 2026-12-15

## Context

The mobile app (Capacitor, `mobile/`) opens the server's own web app in a web view, as the
desktop app does. The desktop app signs in through its own window with a PKCE challenge, gets
the session token from `POST /api/auth/desktop/token` and adds it to every request as
`Authorization: Bearer` (ADR 0032); the pages never see it. The administrators can turn the
web app off: browsers signed in with the session cookie are turned away, bearer tokens are
not.

A web view on Android or iOS cannot add a header to every request of its pages (fetch,
WebSocket, images), so the mobile app needs the session in the web view's cookie. Before this
decision a mobile session was an ordinary browser session, and turning the web app off locked
the mobile app out.

## Decisions

1. **Sessions belong to an app or to a browser.** `sessions.app` is true for a session made by
   a desktop or mobile sign-in (one with a `desktop` challenge); it is set when the session is
   created and never changes.
2. **The web app gate lets an app's session through, however it is carried.** A request with
   the session cookie of an app's session passes while the web app is off; the cookie of a
   browser session is turned away as before. The server decides from how the session was made,
   never from the user agent.
3. **The mobile app signs in like the desktop app.** When a page of the server navigates to
   `/api/auth/login`, the app adds the S256 challenge of a verifier only it knows. The sign-in
   ends at `/desktop/signed-in?code=…`; the app exchanges the code natively and sets the session
   cookie in the web view itself (`__Host-cenacle_session`, HttpOnly, Secure, SameSite=Lax), as
   the server would. The pages never see the token or the verifier, and still get no bridge
   into the app.
4. **The pages know they are in the mobile app only for their own screens.** The web view adds
   `CenacleMobile/<version>` to its user agent; the web app then shows the sign-in page while
   browsers are turned away, and offers _Change server_, which opens `cenacle://servers` (the
   app's pairing page). Faking the user agent gains a browser nothing: its session is still a
   browser's.
5. **On launch the app opens the server it last used**; the pairing page shows only when there
   is none or when people choose to change servers.

## Consequences

- Turning the web app off no longer signs people out of the mobile app. A mobile session made
  before this release is a browser session: while the web app is off it is turned away once,
  and the next sign-in makes an app's session.
- Someone determined can still run the app's sign-in by hand and carry the session in a
  browser, as with the desktop app; turning the web app off is a policy for people, not a
  security boundary, and the sign-in itself (password, code, networks) is unchanged.
- The Android app needs Android 8.0 (API 26) or later; the iOS app gets the same sign-in when
  it is built on macOS.
