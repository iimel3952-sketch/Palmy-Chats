# Features

**Palmy — all your chats in one app.**
**Owner:** Palmy Flask LLC · **Status:** test build (in-memory only)

This page separates what works in the current test build from what is planned, so nothing here overpromises. The app has four tabs: Inbox, Accounts, Search, and Views.

## In the current test build

### One inbox for every app (Inbox tab)
- A single inbox that lists people across WhatsApp, Instagram, Messenger, Discord, Telegram, and iMessage, with each person's apps, labels, and last message.
- Add a person by name and pick which apps you talk to them on. The inbox starts empty — there are no sample chats.
- Pin people so they stay easy to find.

### Same person, many apps, one chat
- Opening a person combines their messages from different apps into one conversation, in time order.
- An app switcher inside the chat lets you pick which app you are writing in; each message is tagged with its app.
- A composer with a Send button; sent messages appear in the thread immediately, in memory.

### Search every chat (Search tab)
- One search box searches names and messages across all apps at once.

### Custom views and labels (Views tab)
- Built-in views: All chats and Pinned.
- Create your own views with a name and a filter (a label or an app name), for example a Work view.
- Add your own labels to a person (for example, family or work).

### Honest Connect grid (Accounts tab)
- A "Connect Chat Accounts" grid for WhatsApp, Instagram, Messenger, Discord, Telegram, and iMessage.
- Tapping a platform explains the real connection route and its limits, and lets you track your setup with a checklist — there are no fake logins. See [ACCOUNTS.md](ACCOUNTS.md) for the account-by-account list.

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
