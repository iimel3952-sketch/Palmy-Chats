# Accounts

**Palmy — all your chats in one app.**
**Owner:** Palmy Flask LLC · **Status:** test build — no real account is connected yet

Palmy lists six chat platforms. In the current test build, the Accounts tab shows the real connection route for each one and lets you track your setup with a checklist. Tapping a platform does **not** sign you in, and Palmy never asks for another platform's password. There are no fake logins.

## Account list

| # | Platform | Account that can connect | Official route | What it means |
|---|----------|--------------------------|---------------|---------------|
| 1 | WhatsApp | WhatsApp Business number | Business number only | The official Cloud API needs a registered WhatsApp Business number. Personal WhatsApp has no official API — no fake login here. |
| 2 | Instagram | Business / creator account | Business / creator only | Meta messaging APIs cover business and creator accounts, not a personal inbox. |
| 3 | Messenger | Facebook Page | Facebook Page only | Connects a Facebook Page inbox through Meta, not your personal Messenger. |
| 4 | Discord | Bot / server | Bot / server only | Discord connects bots to servers. Personal DMs cannot be connected; self-bots break Discord rules. |
| 5 | Telegram | Telegram bot | Bot only | Telegram bots can message people who start the bot. Your personal chats stay in Telegram. |
| 6 | iMessage | None (Apple ID not connectable) | Manual log | Apple has no iMessage API for other apps. Log important threads here by hand. |

## Palmy account

There is no Palmy account in the test build: no sign-up, no sign-in, and no server storing your chats. Everything is held in memory on your device and is gone when the app closes or reloads. See [PRIVACY.md](PRIVACY.md).

## Rules for every account

- Connect only accounts that belong to you (or that you are authorized to manage, such as your business number, Page, server, or bot).
- Sign in only through the platform's official route. Never type a WhatsApp, Instagram, Messenger, Discord, Telegram, or Apple password into Palmy.
- Personal accounts with no official API stay unconnected. Palmy will not use unofficial workarounds, scraped sessions, or self-bots.
- Each platform's own terms and privacy policy still apply to that account. Palmy is not affiliated with or endorsed by WhatsApp, Meta, Discord, Telegram, or Apple.
- If a real connection is added later, you will be able to disconnect it, and this file and [PRIVACY.md](PRIVACY.md) will be updated to explain what is stored and how to delete it.

## Test access

The test build runs in Expo Go (Expo account: `palmyflaskstudio`). That Expo account is for testing the app only; it is not a Palmy user account and it does not connect any chat platform.
