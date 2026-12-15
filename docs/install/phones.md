# Cenacle on phones

People use Cenacle on a phone in one of two ways:

- **Android:** the Cenacle app (`mobile/`, `Cenacle-<version>.apk` on GitHub Releases). It
  pairs with the server like the desktop app, signs in with Cenacle ID and keeps its session
  even when the administrator turns the web app off (ADR 0074).
- **iPhone and iPad:** the web app, added to the Home Screen from Safari. It opens on its
  own, without Safari's address bar, and can notify like an app. There is no iOS app yet.

## Notifications

Phones get notifications while Cenacle is closed only through web push, so turn it on
(`CENACLE_WEB_PUSH=true` and `CENACLE_WEB_PUSH_SUBJECT`, [settings](README.md)). It reaches
the internet: the push services of the phone makers or, on Android, the UnifiedPush
distributor each person chooses (ADR 0075). Messages are encrypted to keys only the phone
holds.

- **Android:** install a UnifiedPush distributor once (ntfy, for example, from F-Droid or
  the Play Store), open it once and allow its notifications. Cenacle then asks whether it may
  notify and, the first time, turns on _Notify me on this device when Cenacle is closed_ by
  itself.
- **iPhone (iOS 16.4 or later):** notifications work only in the web app added to the Home
  Screen, never in a Safari tab (whose notification settings say so). Open the server in
  Safari, tap _Share_, then _Add to Home Screen_, and leave _Open as Web App_ on. Open
  Cenacle from the new icon, sign in, and in _Settings > Notifications_ turn on _Notify me on
  this device when Cenacle is closed_; iOS asks once.

The server sends each notification in the declarative form as well (`web_push: 8030`), so
on iOS 18.4 and later the phone shows it without waking the web app, which iOS may have
stopped.

## Known limits

- An iPhone's web app opens the server it was added from; for another server, add it again.
- The web app follows the administrator's switch for the web app: when it is off, iPhones
  cannot use Cenacle.
- Calls on an iPhone run in the web app while it is open.
