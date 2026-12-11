![Palmy Chats](docs/palmy-chats.png)

![Palmy Chats](docs/palmy-chats.gif)

# Palmy All Chats (Expo Go test)


All chats one place: Connect Chat Accounts grid (WhatsApp, Instagram, Messenger,
Discord, Telegram, iMessage) with honest connect limits and no fake logins,
single inbox, same person many apps in one chat with an app switcher, search
every chat, custom views and labels.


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


## Honest limits
- Test build: people/messages are logged in the app only (in memory, reset on
  reload). Nothing is sent to WhatsApp/Instagram/etc.
- Personal accounts have no official API on those platforms; the Accounts tab
  shows the real route for each (business number, Page, bot, manual log).
- Verified 2026-12-11: typecheck passes; iOS bundle loads through the tunnel
  (HTTP 200, 714 modules).



## Accounts

Palmy lists six chat platforms. In the current test build, no real account is connected yet: the Accounts tab shows the real connection route for each one, and Palmy never asks for another platform's password. See [ACCOUNTS.md](ACCOUNTS.md) for the full account list.

| Platform | Account that can connect | Official route | What it means |
| --- | --- | --- | --- |
| WhatsApp | WhatsApp Business number | Business number only | The official Cloud API needs a registered WhatsApp Business number. Personal WhatsApp has no official API — no fake login here. |
| Instagram | Business / creator account | Business / creator only | Meta messaging APIs cover business and creator accounts, not a personal inbox. |
| Messenger | Facebook Page | Facebook Page only | Connects a Facebook Page inbox through Meta, not your personal Messenger. |
| Discord | Bot / server | Bot / server only | Discord connects bots to servers. Personal DMs cannot be connected; self-bots break Discord rules. |
| Telegram | Telegram bot | Bot only | Telegram bots can message people who start the bot. Your personal chats stay in Telegram. |
| iMessage | None (Apple ID not connectable) | Manual log | Apple has no iMessage API for other apps. Log important threads here by hand. |
