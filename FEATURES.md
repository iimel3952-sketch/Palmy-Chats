# Features

**Palmy — all your chats in one app.**
**Owner:** Palmy Flask LLC · **Status:** test build (in-memory only)

This page separates what works in the current test build from what is planned, so nothing here overpromises.

## In the current test build

### One inbox for every app
- A single inbox that lists chats from WhatsApp, Instagram, Messenger, Discord, Telegram, and iMessage side by side, each with its app badge, last message, time, and unread count.
- Sample chats are included so the inbox can be tried right away.

### Same person, many apps, one chat
- Opening a person combines their threads from different apps into one conversation.
- An app switcher inside the chat shows which app each message came from and lets you pick which app you are writing in.
- A composer with a Send button; sent messages appear in the thread immediately, in memory.

### Search every chat
- One search box filters the inbox by person or message text across all apps at once.

### Custom views and labels
- Views: All chats, Unread, People, Groups, plus custom views you name yourself (for example, Work or Family).
- Labels you can apply to chats, with your own label names.

### Honest Connect grid
- A "Connect Chat Accounts" grid for WhatsApp, Instagram, Messenger, Discord, Telegram, and iMessage.
- Tapping a platform explains the real connection route and its limits — there are no fake logins. See [ACCOUNTS.md](ACCOUNTS.md) for the account-by-account list.

### Privacy by design (test build)
- Everything is held in memory on the device. Nothing is sent to any platform, nothing is stored after the app closes or reloads, and there is no Palmy account, server sync, advertising, or tracking in this build. See [PRIVACY.md](PRIVACY.md).

### Try it
- The test build runs in Expo Go (Expo account: `palmyflaskstudio`).

## Not in the test build yet

- Real account sign-in or connection to any platform.
- Sending or receiving real messages.
- Saving chats between sessions, syncing between devices, or push notifications.
- Attachments, voice notes, calls, or reactions.

Messages typed into the test build are never delivered.

## Planned direction

- Connect accounts only through official routes where a platform offers them (official APIs or OAuth), and say plainly where no official route exists for personal accounts.
- Keep the one-inbox, one-person-many-apps experience as real connections are added.

Planned items are direction, not promises or release dates. This file will be updated as features ship.
