# Postroom

Schedule a post to several social platforms at once, follow its numbers, answer your audience, brands and
collaborators from one inbox, and share the work with a team.

> **Practice mode** is on by default: publishing, numbers, followers and audience comments are simulated. To post to real accounts, follow
> [docs/going-live.md](docs/going-live.md).

## Run it

You need Node 22+, pnpm and PostgreSQL.

```sh
pnpm install
cp apps/api/.env.example apps/api/.env
createdb postroom
pnpm db:migrate
pnpm db:seed     # optional demo data
pnpm dev         # web on http://localhost:3100, API on port 4100
```

Demo accounts use the password `postroom-demo`: `creator@postroom.test`, `brand@postroom.test` and
`collab@postroom.test`. Seeding again resets only these three accounts.

`collab@postroom.test` is an editor on the creator's team, so it shows what a teammate sees.

To turn on the AI caption writer, set `ANTHROPIC_API_KEY` in `apps/api/.env` and restart the API. Everything else works
without it.

Emails for confirming an address or resetting a password are printed in the terminal until `SMTP_URL` is set.

## Checks

```sh
createdb postroom_test   # once; the API tests erase this database
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

## Layout

| Path | What it holds |
| --- | --- |
| `packages/shared` | Platform rules, validation schemas and response types used by both apps |
| `apps/api` | Express API. Each folder in `src/modules` is one feature: routes plus a service |
| `apps/api/src/publishing` | Background worker that sends due posts and refreshes metrics |
| `apps/api/src/platforms` | One file per platform: sign-in, publishing and numbers |
| `apps/web` | Next.js app. Pages in `src/app` are thin; features live in `src/features` |

## Pages

| Page | What it does |
| --- | --- |
| Dashboard | Followers, engagement, queue and latest alerts |
| Create Post | Caption, AI captions, media, platforms, schedule or timer, live preview |
| Scheduled Posts | Every post by status, as cards or on a calendar |
| Notifications | Alerts from all platforms |
| Unified Inbox | Audience comments, brands and collaborators |
| Analytics | Views, likes, comments, engagement, followers and best times |
| AI Assistant | Forecast, best time, hashtags, tips and the caption writer |
| Team | Members, roles, invitations and recent activity |
| Settings | Profile, connected platforms and notifications |

## Teams

Each creator owns a workspace. Admins can post, connect accounts and manage the team; editors can post and answer the
audience; viewers can only look. Someone in several workspaces switches between them in the account menu.

## How numbers are worked out

- Engagement is likes plus comments per view. Platforms that do not report views are left out.
- Follower growth only counts accounts from the day they were first checked, so connecting one is not growth.
- Best times, the forecast, hashtags and tips are calculated from the last 90 days of posts and need at least five.
- Only the caption writer uses an AI model. It is sent the topic and up to five of the creator's best captions.

## How publishing works

- A worker inside the API process looks for due posts every five seconds. Rows are locked while being claimed,
  so several API servers can run without sending a post twice.
- Each platform succeeds or fails on its own, and a retry only covers the ones that failed.
- If a server stops mid-post, that post is marked failed instead of being resent, because the platform may
  already have it.

## Security

- Platform sign-ins are encrypted in the database with `ENCRYPTION_KEY`.
- Sessions and emailed links are stored as hashes. Links work once, and resetting a password signs out every device.
- People must confirm their email before they can send messages.

## Known limits

- Uploads are stored on the API server's disk. Use object storage before running several servers.
- TikTok only works in practice mode.
- Audience comments only exist in practice mode. Reading and answering them on real platforms is not built yet.
- LinkedIn and Reddit do not share follower counts with Postroom.
- Push notifications come from an open browser tab, not from a server.
- A conversation shows its latest 200 messages.
- Metric days are UTC days.
