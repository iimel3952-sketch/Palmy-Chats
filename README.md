![Palmy Chats](docs/palmy-chats.png)

![Palmy Chats](docs/palmy-chats.gif)

# Palmy All Chats (Expo Go test)

All chats one place: Connect Chat Accounts grid (WhatsApp, Instagram, Messenger,
Discord, Telegram, iMessage) with honest connect limits and no fake logins,
single inbox, same person many apps in one chat with an app switcher, search
every chat, custom views and labels.

## Accounts list

| # | Platform | Account that can connect | Route |
|---|----------|--------------------------|-------|
| 1 | WhatsApp | WhatsApp Business number | Business number only |
| 2 | Instagram | Business / creator account | Business / creator only |
| 3 | Messenger | Facebook Page | Facebook Page only |
| 4 | Discord | Bot / server | Bot / server only |
| 5 | Telegram | Telegram bot | Bot only |
| 6 | iMessage | None (Apple ID not connectable) | Manual log |

No real account is connected yet in this test build, and there are no fake
logins. Full details: [ACCOUNTS.md](ACCOUNTS.md).

## Test in Expo Go
1. Open Expo Go on your iPhone (signed in as palmyflaskstudio).
2. Open: exp://hpvfasw-palmyflaskstudio-8082.exp.direct
   (tunnel link is session-specific; if it stops working, restart below.)

## Run it again
```
cd ~/workspace/your_files/palmy-all-chats-expo
npx expo start --tunnel ngrok --port 8082
```
Port 8082 so it can run next to Palmy Agent on 8081.

## Real features (v1.1.0, 2026-12-11)
- **SQLite persistence** — people, messages, labels, views, platform setup,
  reminders and activity live in `palmy-chats.db` on the phone. Close and
  reopen the app: everything is still there. No more in-memory reset.
- **Real search** — SQL search across names, labels and message text.
- **Pin / labels / views** — saved in SQLite, really filter the inbox
  (All, Pinned, Unread, or your own label/platform views).
- **Notifications** — real local notifications: follow-up reminders
  (1 hour / tomorrow) scheduled on the phone, unread badge counts.
- **Share / import** — export all data as JSON via the share sheet or
  clipboard, share a single chat transcript, import from a JSON file or
  pasted JSON (duplicates skipped).
- **Platform connect** — official routes only, with official docs links and
  a saved setup checklist per platform. No fake logins, no passwords, no
  tokens stored in the app.

## Honest limits
- Messages are logged/saved in Palmy Chats only until a platform is connected
  through its official route with a server holding the token. Nothing here
  pretends to send to WhatsApp/Instagram/etc.
- Personal accounts have no official API on those platforms; the Accounts tab
  shows the real route for each (business number, Page, bot, manual log).
- Verified 2026-12-11: typecheck passes; iOS bundle exports (716 modules)
  and the Expo tunnel serves it (HTTP 200).

## Photos redesign (v1.2.0, 2026-12-11)
- **Connect / Add Account grid — all 26 apps**: WhatsApp, Instagram, Messenger,
  Discord, Google Chat, Google Messages, Google Voice, LINE, LinkedIn, Signal,
  Slack, Telegram, Tumblr, X, Viber, Snapchat, WeChat, ChatGPT, Dots, Grok,
  GroupMe, Reddit, iMessage, Threads, TikTok, Microsoft Teams. Tap a tile for
  its honest route, official docs, setup checklist, and to save accounts.
- **Multiple accounts + Spaces**: save many accounts per app, each in a Space
  (Personal / Business / Trucks / your own); Inbox Space chips really filter.
- **Inbox like the photos**: Inbox / Archive / Requests segments, colored
  initial avatars with app badge + unread badge, pin, labels.
- **Switch chats**: avatar strip in a chat jumps between people; app switcher
  keeps the same person across all 26 apps.
- **Search filters**: All / Names / Labels / Messages + per-app filter, real SQL.
- **Custom views**: name + icon + color picker, saved in SQLite.
- **Phone ↔ Desk**: export/import JSON via share sheet, clipboard or file is
  the real sync today; live sync still needs a server holding platform tokens.
- Verified 2026-12-11: typecheck passes; iOS bundle exports (716 modules);
  Expo tunnel on port 8082 serves HTTP 200. Reload Expo Go to see v1.2.0.

## Light white/blue redesign (v1.3.0, 2026-12-11)
Ji's 7 photos, light theme — dark background and dark purple chips removed
(stored purple view/space colors migrate to blue on launch):
- **Connect Chat Accounts**: all 26 app icons in a grid, search bar fixed at
  the bottom filters the grid live; tap a tile for its honest route, official
  docs, checklist, and to save accounts (multiple per app, per Space).
- **Inbox dropdown**: Inbox / Archive / Requests dropdown with counts, Spaces
  dropdown, avatar grid with app + unread badges above the chat list.
- **Same-person switch sheet**: tap the chat name or Switch bar — bottom sheet
  switches the same person across apps (with saved account counts) or switches
  person from the avatar grid.
- **Search categories**: All / Images / Videos / Links / Files / Drafts /
  Audio / Recent. Media kinds are detected from saved message text (links,
  photo.jpg, clip.mp4, song.mp3, doc.pdf…); Drafts are real — typing in a chat
  auto-saves a draft in SQLite, sending clears it; Recent is latest first.
- **Custom views**: Name + Icon + Color fields with a live preview chip,
  saved in SQLite and really filter the inbox.
- **Multiple accounts / Spaces sheet**: every Space with its accounts listed,
  tap to filter the Inbox, create a Space, jump to Connect to add accounts.
- **Phone ↔ Desk**: export/import JSON (share sheet, clipboard, file) in More;
  live sync still needs a server holding platform tokens.
- Bottom tab bar: Inbox / Connect / Search / Views / More. White/blue
  everywhere, light status bar, `userInterfaceStyle: light`.
