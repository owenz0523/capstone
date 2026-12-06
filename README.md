# Ketchup

Capstone prototype (team Mustard): plan hangouts by collecting availability and preferences in one shared link. The project scope is in `abstract.md`.

## How it works

1. The host creates an event (date range, daily hours, duration) and shares the link.
2. Guests mark when they're free or maybe. No account is needed.
3. The host sees times ranked by who can come, optionally runs a poll, and confirms one.
4. Guests RSVP, and anyone can add the event to their calendar.

Hosts can also add guests by phone number to get personal links, mark who must attend, and set a reply-by date.

## Run

Needs Node 22.13+ (`node:sqlite`). With nvm: `nvm use 24`.

```
npm install
npm run dev        # http://localhost:3000
npm test
npm run typecheck
```

Data lives in a local SQLite file, `ketchup.db`. Databases from earlier versions (including ones with plain-text passwords) are upgraded in place on first start, so existing accounts and events are kept. Delete the file to reset.

Set `SESSION_SECRET` in production. Without it, sessions are signed with a public development key.

## Layout

- `app/` pages, server actions (`actions.ts`) and auth routes
- `components/` UI
- `lib/` scheduling logic (`schedule.ts`), data access (`store.ts`, `polls.ts`, `guests.ts`) and auth helpers
- `reviews/` MP2 peer reviews
